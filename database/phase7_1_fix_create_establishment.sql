-- Pap&ando | Fase 7.1 (fix) - Cadastro de estabelecimento via RPC
-- =====================================================================
-- PROBLEMA CORRIGIDO:
--   O insert em public.establishments falhava com
--   "new row violates row-level security policy for table establishments"
--   porque a policy establishments_insert exige:
--      created_by = auth.uid() AND status = 'pending'
--   e a coluna created_by estava SEM DEFAULT no banco.
--   Alem disso, establishment_owners nao tem policy de INSERT,
--   entao criar o vinculo de dono tambem falharia.
--
-- SOLUCAO:
--   1. Garante o DEFAULT auth.uid() na coluna created_by.
--   2. Cria a RPC create_establishment(...) SECURITY DEFINER que:
--      - exige usuario autenticado
--      - grava created_by = auth.uid() explicitamente
--      - forca status = 'pending' (ninguem se autoaprova)
--      - cria o vinculo em establishment_owners na mesma transacao
--      - retorna o id do estabelecimento criado
--   3. Fecha o delete: dono nao apaga o proprio estabelecimento
--      (somente admin).
--
-- Idempotente. Rodar mais de uma vez nao causa erro.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Default de created_by (corrige a causa raiz do erro de RLS)
-- ---------------------------------------------------------------------
alter table public.establishments
  alter column created_by set default auth.uid();

-- ---------------------------------------------------------------------
-- 2. RPC de cadastro
-- ---------------------------------------------------------------------
drop function if exists public.create_establishment(text, text, text, text, text, text, text, text);

create or replace function public.create_establishment(
  p_name text,
  p_category text,
  p_city text,
  p_state text,
  p_description text default null,
  p_phone text default null,
  p_address text default null,
  p_cnpj text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if coalesce(trim(p_name), '') = '' then
    raise exception 'name is required';
  end if;
  if coalesce(trim(p_category), '') = '' then
    raise exception 'category is required';
  end if;
  if coalesce(trim(p_city), '') = '' then
    raise exception 'city is required';
  end if;
  if coalesce(trim(p_state), '') = '' then
    raise exception 'state is required';
  end if;

  insert into public.establishments (
    name, category, city, state,
    description, phone, address, cnpj,
    status, created_by
  )
  values (
    trim(p_name),
    trim(p_category),
    trim(p_city),
    upper(left(trim(p_state), 2)),
    nullif(trim(coalesce(p_description, '')), ''),
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_address, '')), ''),
    nullif(trim(coalesce(p_cnpj, '')), ''),
    'pending',
    v_uid
  )
  returning id into v_id;

  insert into public.establishment_owners (establishment_id, owner_id)
  values (v_id, v_uid)
  on conflict do nothing;

  return v_id;
end;
$$;

revoke all on function public.create_establishment(text, text, text, text, text, text, text, text) from public;
revoke all on function public.create_establishment(text, text, text, text, text, text, text, text) from anon;
grant execute on function public.create_establishment(text, text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Dono nao apaga o proprio estabelecimento; somente admin
-- ---------------------------------------------------------------------
drop policy if exists "owner deletes own establishment" on public.establishments;
drop policy if exists "admin deletes establishments" on public.establishments;
create policy "admin deletes establishments"
  on public.establishments for delete
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Vinculo de dono: o dono pode se remover, admin gerencia tudo
--    (INSERT continua exclusivo da RPC, para nao permitir vinculo com
--     estabelecimento de outra pessoa)
-- ---------------------------------------------------------------------
drop policy if exists "owner removes own link" on public.establishment_owners;
create policy "owner removes own link"
  on public.establishment_owners for delete
  using (owner_id = auth.uid() or public.is_admin());

-- =====================================================================
-- Verificacao rapida (pode rodar separado):
--   select column_name, column_default
--     from information_schema.columns
--    where table_name = 'establishments' and column_name = 'created_by';
-- =====================================================================
