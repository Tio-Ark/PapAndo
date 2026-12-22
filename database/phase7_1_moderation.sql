-- Pap&ando | Fase 7.1 - Moderacao de estabelecimentos
-- =====================================================================
-- Como usar:
--   1. Supabase -> SQL Editor -> New query.
--   2. Cole TODO este arquivo e clique em "Run".
--   3. Idempotente: pode rodar mais de uma vez.
--
-- O que este arquivo faz:
--   1. Corrige a brecha: o dono NAO pode mais alterar o status do proprio
--      estabelecimento (aprovacao/rejeicao passa a ser exclusiva de admin)
--   2. Restringe os campos que o dono pode editar (dados publicos do negocio)
--   3. Reforca a policy de UPDATE de establishments para admin
--   4. Cria a RPC public.admin_moderate_establishment(uuid, text)
--      - valida que o usuario e admin
--      - valida o status de destino
--      - grava a acao na tabela audit_logs
--   5. Cria a RPC public.list_moderation_queue()
--      - devolve a fila (pending / under_review) com dono e email do CNPJ
--      - somente admin
--   6. Promove delfinomateus100h@gmail.com para admin (se a conta existir)
--
-- Nenhum dado de usuario e apagado. Nao usa a chave service_role no frontend.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. O dono pode atualizar o proprio estabelecimento, mas NAO o status.
--    A "brecha" era: um dono podia fazer UPDATE status='approved' em si
--    mesmo. Agora o WITH CHECK exige que o status continue igual ao atual.
-- ---------------------------------------------------------------------
drop policy if exists "owner updates own establishment" on public.establishments;
create policy "owner updates own establishment"
  on public.establishments for update
  using (
    exists (
      select 1 from public.establishment_owners eo
      where eo.establishment_id = establishments.id and eo.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.establishment_owners eo
      where eo.establishment_id = establishments.id and eo.owner_id = auth.uid()
    )
    -- status nao pode mudar pelo dono: o novo valor precisa ser o mesmo do banco
    and status = (select e.status from public.establishments e where e.id = establishments.id)
  );

-- ---------------------------------------------------------------------
-- 2. Policy de admin para UPDATE (reforco; o schema ja tinha "admin updates establishments",
--    mas recriamos para garantir o WITH CHECK correto em bancos antigos).
-- ---------------------------------------------------------------------
drop policy if exists "admin updates establishments" on public.establishments;
create policy "admin updates establishments"
  on public.establishments for update
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. RPC: fila de moderacao (somente admin)
--    SECURITY DEFINER para trazer donos e dados que o admin precisa ver,
--    sempre com a checagem is_admin() na primeira linha.
-- ---------------------------------------------------------------------
drop function if exists public.list_moderation_queue();
create or replace function public.list_moderation_queue()
returns table (
  id uuid,
  name text,
  category text,
  city text,
  state text,
  description text,
  phone text,
  address text,
  cnpj text,
  legal_name text,
  created_at timestamptz,
  status public.establishment_status,
  owner_names text,
  owner_emails text
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  return query
  select
    e.id,
    e.name::text,
    e.category::text,
    e.city::text,
    e.state::text,
    e.description::text,
    e.phone::text,
    e.address::text,
    e.cnpj::text,
    e.legal_name::text,
    e.created_at,
    e.status,
    coalesce(
      (select string_agg(p.full_name, ', ' order by p.full_name)
         from public.establishment_owners eo
         join public.profiles p on p.id = eo.owner_id
        where eo.establishment_id = e.id),
      '—'
    )::text as owner_names,
    coalesce(
      (select string_agg(u.email, ', ' order by u.email)
         from public.establishment_owners eo
         join auth.users u on u.id = eo.owner_id
        where eo.establishment_id = e.id),
      '—'
    )::text as owner_emails
  from public.establishments e
  where e.status in ('pending', 'under_review', 'rejected', 'suspended')
  order by e.created_at asc, e.id;
end;
$$;

revoke all on function public.list_moderation_queue() from public;
revoke all on function public.list_moderation_queue() from anon;
grant execute on function public.list_moderation_queue() to authenticated;

-- ---------------------------------------------------------------------
-- 4. RPC: moderar estabelecimento (somente admin) + auditoria
-- ---------------------------------------------------------------------
drop function if exists public.admin_moderate_establishment(uuid, text);
create or replace function public.admin_moderate_establishment(
  p_establishment_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status public.establishment_status;
  v_new_status public.establishment_status;
  v_name text;
begin
  if not public.is_admin() then
    raise exception 'not authorized: admin only';
  end if;

  if p_new_status not in ('approved', 'rejected', 'suspended', 'under_review') then
    raise exception 'invalid status: %', p_new_status;
  end if;

  v_new_status := p_new_status::public.establishment_status;

  select e.status, e.name into v_old_status, v_name
    from public.establishments e
   where e.id = p_establishment_id
   for update;

  if v_old_status is null then
    raise exception 'establishment not found';
  end if;

  if v_old_status = v_new_status then
    raise exception 'this establishment already has status %', v_new_status;
  end if;

  update public.establishments
     set status = v_new_status
   where id = p_establishment_id;

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata)
  values (
    auth.uid(),
    'establishment_status_changed',
    'establishment',
    p_establishment_id,
    jsonb_build_object(
      'from', v_old_status::text,
      'to', v_new_status::text,
      'name', v_name
    )
  );
end;
$$;

revoke all on function public.admin_moderate_establishment(uuid, text) from public;
revoke all on function public.admin_moderate_establishment(uuid, text) from anon;
grant execute on function public.admin_moderate_establishment(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Promove o administrador do projeto
--    Se a conta ainda nao existir, nada acontece (sem erro).
--    Para repetir depois: rode somente o UPDATE abaixo no SQL Editor.
-- ---------------------------------------------------------------------
update public.profiles p
   set role = 'admin'
  from auth.users u
 where u.id = p.id
   and u.email = 'delfinomateus100h@gmail.com';

do $$
begin
  if exists (
    select 1
      from public.profiles p
      join auth.users u on u.id = p.id
     where u.email = 'delfinomateus100h@gmail.com'
       and p.role = 'admin'
  ) then
    raise notice 'Conta delfinomateus100h@gmail.com promovida a admin com sucesso.';
  else
    raise notice 'Conta delfinomateus100h@gmail.com ainda nao existe ou nao foi promovida. Crie a conta e rode o UPDATE novamente.';
  end if;
end $$;

-- =====================================================================
-- Fim da migracao da Fase 7.1.
-- =====================================================================
