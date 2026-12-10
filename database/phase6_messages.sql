-- Pap&ando | Fase 6 - Mensagens reais
-- =====================================================================
-- Como usar:
--   1. Abra o projeto no Supabase -> SQL Editor.
--   2. Cole TODO o conteudo deste arquivo e clique em "Run".
--   3. Pode ser executado mais de uma vez (idempotente).
--
-- O que este arquivo faz:
--   0. Remove as politicas RLS e funcoes antigas de mensagens (sem apagar dados)
--   1. Cria a funcao auxiliar public.is_conversation_participant(uuid)
--   2. Corrige as politicas RLS de conversations, conversation_participants
--      e messages (leitura entre participantes, sem recursao)
--   3. Cria a RPC public.create_conversation(participant_ids uuid[])
--   4. Cria a RPC public.mark_conversation_read(conversation_id uuid)
--   5. Habilita Realtime na tabela messages
--   6. Cria indice para listar conversas por participante
--
-- Nao apaga dados. Nao usa a chave service_role no frontend.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Limpeza das versoes antigas (seguro e reversivel)
--
--    O PostgreSQL nao permite renomear parametros de uma funcao existente
--    via CREATE OR REPLACE, e nao deixa remover a funcao enquanto houver
--    politicas que dependam dela. Por isso:
--      a) removemos TODAS as politicas das 3 tabelas de mensagens
--         (inclusive politicas de nomes desconhecidos de versoes antigas);
--      b) removemos as funcoes antigas.
--    Os incisos (c) e (d) recriam politicas e funcoes abaixo.
--    Nenhum DADO de tabela e apagado; apenas regras de acesso.
-- ---------------------------------------------------------------------

-- (a) Politicas de conversations
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'conversations'
  loop
    execute format('drop policy if exists %I on public.conversations', r.policyname);
  end loop;
end $$;

-- (b) Politicas de conversation_participants
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'conversation_participants'
  loop
    execute format('drop policy if exists %I on public.conversation_participants', r.policyname);
  end loop;
end $$;

-- (c) Politicas de messages
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'messages'
  loop
    execute format('drop policy if exists %I on public.messages', r.policyname);
  end loop;
end $$;

-- (d) Funcoes antigas (agora sem dependencias)
drop function if exists public.is_conversation_participant(uuid);
drop function if exists public.create_conversation(uuid[]);
drop function if exists public.mark_conversation_read(uuid);

-- ---------------------------------------------------------------------
-- 1. Helper: o usuario atual participa desta conversa?
-- SECURITY DEFINER evita recursao nas politicas de conversation_participants.
-- ---------------------------------------------------------------------
create or replace function public.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = p_conversation_id
      and cp.profile_id = auth.uid()
  );
$$;

revoke all on function public.is_conversation_participant(uuid) from public;
grant execute on function public.is_conversation_participant(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Indice para buscar conversas do usuario atual
-- ---------------------------------------------------------------------
create index if not exists conversation_participants_profile_idx
  on public.conversation_participants(profile_id);

-- ---------------------------------------------------------------------
-- 3. Politicas RLS
-- ---------------------------------------------------------------------

-- conversations: somente participantes (ou admin) leem.
-- A criacao acontece exclusivamente pela RPC create_conversation (mais abaixo),
-- por isso NAO existe policy de INSERT para usuarios comuns aqui.
drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations"
  on public.conversations for select using (
    public.is_conversation_participant(id) or public.is_admin()
  );

drop policy if exists "admin manages conversations" on public.conversations;
create policy "admin manages conversations"
  on public.conversations for all
  using (public.is_admin()) with check (public.is_admin());

-- conversation_participants: um participante pode ver todos os participantes
-- das conversas em que esta inserido (necessario para mostrar o nome do outro).
drop policy if exists "participants read self" on public.conversation_participants;
drop policy if exists "participants read conversation participants" on public.conversation_participants;
create policy "participants read conversation participants"
  on public.conversation_participants for select using (
    profile_id = auth.uid()
    or public.is_conversation_participant(conversation_id)
    or public.is_admin()
  );

drop policy if exists "admin manages participants" on public.conversation_participants;
create policy "admin manages participants"
  on public.conversation_participants for all
  using (public.is_admin()) with check (public.is_admin());

-- messages: participantes leem e enviam como eles mesmos.
drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages"
  on public.messages for select using (
    public.is_conversation_participant(conversation_id) or public.is_admin()
  );

drop policy if exists "participants send messages" on public.messages;
create policy "participants send messages"
  on public.messages for insert with check (
    sender_id = auth.uid()
    and public.is_conversation_participant(conversation_id)
  );

-- A policy antiga permitia que o REMETENTE marcasse a propria mensagem como lida
-- (errado). Removemos: a marcacao agora e feita pela RPC mark_conversation_read,
-- que so aceita participantes da conversa. Nao expomos UPDATE direto na tabela.
drop policy if exists "sender or admin marks read" on public.messages;

-- ---------------------------------------------------------------------
-- 4. RPC: cria conversa + participantes de forma atomica
--    - inclui automaticamente o usuario atual
--    - valida que os outros participantes existem
--    - reaproveita conversa 1:1 existente entre as duas pessoas
-- ---------------------------------------------------------------------
create or replace function public.create_conversation(participant_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  -- remove o proprio usuario, nulos e duplicatas
  select array_agg(distinct t.pid)
    into participant_ids
  from unnest(participant_ids) as t(pid)
  where t.pid is not null and t.pid <> v_uid;

  if participant_ids is null or array_length(participant_ids, 1) is null then
    raise exception 'select at least one other participant';
  end if;

  -- todos os participantes precisam existir em profiles
  if exists (
    select 1
    from unnest(participant_ids) as t(pid)
    where not exists (select 1 from public.profiles p where p.id = t.pid)
  ) then
    raise exception 'participant not found';
  end if;

  -- conversa 1:1 ja existente? reaproveita
  if array_length(participant_ids, 1) = 1 then
    select c.id
      into v_conversation_id
    from public.conversations c
    join public.conversation_participants me
      on me.conversation_id = c.id and me.profile_id = v_uid
    join public.conversation_participants other
      on other.conversation_id = c.id and other.profile_id = participant_ids[1]
    where (
      select count(*)
      from public.conversation_participants x
      where x.conversation_id = c.id
    ) = 2
    limit 1;

    if v_conversation_id is not null then
      return v_conversation_id;
    end if;
  end if;

  insert into public.conversations default values
    returning id into v_conversation_id;

  insert into public.conversation_participants(conversation_id, profile_id)
  values (v_conversation_id, v_uid);

  insert into public.conversation_participants(conversation_id, profile_id)
  select v_conversation_id, t.pid
  from unnest(participant_ids) as t(pid);

  return v_conversation_id;
end;
$$;

revoke all on function public.create_conversation(uuid[]) from public;
revoke all on function public.create_conversation(uuid[]) from anon;
grant execute on function public.create_conversation(uuid[]) to authenticated;

-- ---------------------------------------------------------------------
-- 5. RPC: marca como lidas as mensagens recebidas de uma conversa
-- ---------------------------------------------------------------------
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer := 0;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if not public.is_conversation_participant(p_conversation_id) then
    raise exception 'not a participant';
  end if;

  update public.messages
  set read_at = now()
  where conversation_id = p_conversation_id
    and sender_id <> auth.uid()
    and read_at is null;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.mark_conversation_read(uuid) from public;
revoke all on function public.mark_conversation_read(uuid) from anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Realtime: publica a tabela messages para atualizacoes ao vivo
--    (ignora erros se ja estiver publicada ou se a publication nao existir)
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- =====================================================================
-- Fim da migracao da Fase 6.
-- Depois de rodar, recarregue o app e teste com duas contas diferentes.
-- =====================================================================
