-- Pap&ando | PostgreSQL / Supabase (Revised)
-- Correcoes aplicadas (versao revisada):
--  * RLS habilitado em TODAS as tabelas public.*
--  * Profile self-update nao permite trocar o proprio role
--  * Trigger on auth.users que cria profile automaticamente no signup
--  * Funcao public.is_admin() para checagem confiavel em politicas
--  * Trigger tg_set_updated_at para atualizar updated_at automaticamente
--  * Politicas completas de insert/update/delete onde faltavam
--
-- IMPORTANTE:
--  1. Rodar este arquivo inteiro UMA UNICA VEZ no SQL Editor do Supabase.
--  2. Apos rodar, nao inserir usuarios manualmente em auth.users.
--     Use o signUp() do Supabase Auth para que o trigger crie o profile.
--  3. Promover role='admin' ou role='owner' deve ser feito por um adulto
--     de confianca, via SQL Editor com a chave service_role, JAMAIS pelo frontend.
--  4. A chave service_role NUNCA deve ser publicada no frontend ou no GitHub.

create extension if not exists pgcrypto;

-- Enum: papeis de usuario
create type public.app_role as enum ('customer','owner','admin');

-- Enum: situacao do estabelecimento
create type public.establishment_status as enum ('pending','under_review','approved','rejected','suspended');

-- Funcao auxiliar: retorna true se o usuario autenticado tem role='admin'
-- SECURITY DEFINER permite ler profiles sem passar por RLS (somente para esse check)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Funcao generica: preenche updated_at em updates
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ===== Tabelas (mesma estrutura do schema original) =====

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  avatar_url text,
  role public.app_role not null default 'customer',
  public_ranking boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.tg_set_updated_at();

create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  cnpj text unique,
  description text,
  logo_url text,
  cover_url text,
  phone text,
  address text,
  city text not null,
  state char(2) not null,
  category text not null,
  status public.establishment_status not null default 'pending',
  opening_hours jsonb not null default '{}',
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.establishment_owners (
  establishment_id uuid references public.establishments(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  primary key(establishment_id, owner_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  name text not null,
  description text,
  category text,
  price numeric(10,2) not null check(price>=0),
  promotional_price numeric(10,2) check(promotional_price>=0),
  stock integer check(stock>=0),
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  storage_path text not null
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  anonymous boolean not null default false,
  body text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(establishment_id, author_id)
);
create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.tg_set_updated_at();

create table public.review_criteria (
  review_id uuid references public.reviews(id) on delete cascade,
  criterion text not null check(criterion in ('value','taste','seasoning','service','presentation','overall')),
  score smallint not null check(score between 1 and 5),
  primary key(review_id, criterion)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id),
  review_id uuid references public.reviews(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id),
  establishment_id uuid references public.establishments(id),
  body text not null,
  created_at timestamptz default now(),
  visibility text default 'public'
);

create table public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade,
  storage_path text not null
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now()
);

create table public.conversation_participants (
  conversation_id uuid references public.conversations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  primary key(conversation_id, profile_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  sender_id uuid references public.profiles(id),
  body text not null,
  read_at timestamptz,
  created_at timestamptz default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid references public.establishments(id) on delete cascade,
  kind text not null,
  storage_path text not null,
  expires_at date,
  status text not null default 'pending',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id),
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  status text not null default 'open',
  created_at timestamptz default now()
);

create table public.ranking_scores (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id),
  establishment_id uuid references public.establishments(id),
  score numeric(8,2) not null,
  calculated_at timestamptz default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id),
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  target_type text not null,
  target_id uuid,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

-- ===== Indices (mesmos do schema original) =====
create index products_establishment_idx on public.products(establishment_id);
create index reviews_establishment_idx on public.reviews(establishment_id);
create index posts_created_idx on public.posts(created_at desc);
create index messages_conversation_idx on public.messages(conversation_id, created_at);
create index establishments_city_category_idx on public.establishments(city, category);
create index conversation_participants_profile_idx on public.conversation_participants(profile_id);

-- ===== Helpers de mensagens =====
-- SECURITY DEFINER evita recursao nas politicas de conversation_participants.
drop function if exists public.is_conversation_participant(uuid);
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

-- ===== RLS habilitado em TODAS as tabelas =====
alter table public.profiles enable row level security;
alter table public.establishments enable row level security;
alter table public.establishment_owners enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.reviews enable row level security;
alter table public.review_criteria enable row level security;
alter table public.comments enable row level security;
alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.documents enable row level security;
alter table public.reports enable row level security;
alter table public.ranking_scores enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- ===== Politicas =====

-- profiles: qualquer um ve; usuario insere/atualiza apenas a si mesmo, sem trocar o role
create policy "profiles readable"
  on public.profiles for select using (true);
create policy "profile self insert"
  on public.profiles for insert with check (auth.uid() = id);
create policy "profile self update without role change"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
  );

-- establishments: aprovados ficam publicos; donos veem os proprios; insert autenticado; update/delete so admin
create policy "approved establishments public"
  on public.establishments for select using (status = 'approved');
create policy "owners see own establishments"
  on public.establishments for select using (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = establishments.id and eo.owner_id = auth.uid()
    )
  );
create policy "authenticated user creates establishment"
  on public.establishments for insert with check (auth.uid() is not null);
create policy "admin updates establishments"
  on public.establishments for update using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes establishments"
  on public.establishments for delete using (public.is_admin());

-- establishment_owners: dono ve o proprio vinculo; admin gerencia
create policy "owners see own link"
  on public.establishment_owners for select using (
    owner_id = auth.uid() or public.is_admin()
  );
create policy "admin manages owner links"
  on public.establishment_owners for all
  using (public.is_admin()) with check (public.is_admin());

-- products: de aprovados publicos; dono gerencia os seus
create policy "approved products public"
  on public.products for select using (
    exists(
      select 1 from public.establishments e
      where e.id = products.establishment_id and e.status = 'approved'
    )
  );
create policy "owner sees own products"
  on public.products for select using (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = products.establishment_id and eo.owner_id = auth.uid()
    )
  );
create policy "owner or admin manages products"
  on public.products for all
  using (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = products.establishment_id and eo.owner_id = auth.uid()
    )
    or public.is_admin()
  )
  with check (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = products.establishment_id and eo.owner_id = auth.uid()
    )
    or public.is_admin()
  );

-- product_images: mesma logica do produto
create policy "product_images public read"
  on public.product_images for select using (
    exists(
      select 1 from public.products p
      join public.establishments e on e.id = p.establishment_id
      where p.id = product_images.product_id and e.status = 'approved'
    )
  );
create policy "owner or admin manages product_images"
  on public.product_images for all
  using (
    exists(
      select 1 from public.products p
      join public.establishment_owners eo on eo.establishment_id = p.establishment_id
      where p.id = product_images.product_id and eo.owner_id = auth.uid()
    )
    or public.is_admin()
  )
  with check (
    exists(
      select 1 from public.products p
      join public.establishment_owners eo on eo.establishment_id = p.establishment_id
      where p.id = product_images.product_id and eo.owner_id = auth.uid()
    )
    or public.is_admin()
  );

-- reviews: leitura publica; autor gerencia a propria; admin pode moderar (delete)
create policy "reviews public read"
  on public.reviews for select using (true);
create policy "author manages own review"
  on public.reviews for all
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid());

-- review_criteria: leitura junto com a review; autor grava as suas; admin pode moderar
create policy "review_criteria public read"
  on public.review_criteria for select using (
    exists(select 1 from public.reviews r where r.id = review_criteria.review_id)
  );
create policy "author manages own review_criteria"
  on public.review_criteria for all
  using (
    exists(
      select 1 from public.reviews r
      where r.id = review_criteria.review_id and (r.author_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists(
      select 1 from public.reviews r
      where r.id = review_criteria.review_id and r.author_id = auth.uid()
    )
  );

-- comments: leitura publica; autor gerencia os proprios
create policy "comments public read"
  on public.comments for select using (true);
create policy "author manages own comments"
  on public.comments for all
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid());

-- posts: visiveis publicamente; autor gerencia os proprios; admin pode moderar
create policy "posts public read"
  on public.posts for select using (
    visibility = 'public' or author_id = auth.uid() or public.is_admin()
  );
create policy "author manages own posts"
  on public.posts for all
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid());

-- post_images: mesma logica do post
create policy "post_images public read"
  on public.post_images for select using (
    exists(
      select 1 from public.posts p
      where p.id = post_images.post_id
        and (p.visibility = 'public' or p.author_id = auth.uid() or public.is_admin())
    )
  );
create policy "author manages own post_images"
  on public.post_images for all
  using (
    exists(
      select 1 from public.posts p
      where p.id = post_images.post_id and (p.author_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists(
      select 1 from public.posts p
      where p.id = post_images.post_id and p.author_id = auth.uid()
    )
  );

-- conversations: participantes leem; criacao somente via RPC create_conversation
create policy "participants read conversations"
  on public.conversations for select using (
    public.is_conversation_participant(id) or public.is_admin()
  );
create policy "admin manages conversations"
  on public.conversations for all
  using (public.is_admin()) with check (public.is_admin());

-- conversation_participants: participante ve todos os vinculos das suas conversas
create policy "participants read conversation participants"
  on public.conversation_participants for select using (
    profile_id = auth.uid()
    or public.is_conversation_participant(conversation_id)
    or public.is_admin()
  );
create policy "admin manages participants"
  on public.conversation_participants for all
  using (public.is_admin()) with check (public.is_admin());

-- messages: participantes leem; participantes enviam sendo o sender.
-- A marcacao de "lida" e feita pela RPC mark_conversation_read (sem UPDATE direto).
create policy "participants read messages"
  on public.messages for select using (
    public.is_conversation_participant(conversation_id) or public.is_admin()
  );
create policy "participants send messages"
  on public.messages for insert with check (
    sender_id = auth.uid()
    and public.is_conversation_participant(conversation_id)
  );

-- documents: dono sobe e ve os proprios; admin gerencia tudo
create policy "owner uploads documents"
  on public.documents for insert with check (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = documents.establishment_id and eo.owner_id = auth.uid()
    )
  );
create policy "owner sees own documents"
  on public.documents for select using (
    exists(
      select 1 from public.establishment_owners eo
      where eo.establishment_id = documents.establishment_id and eo.owner_id = auth.uid()
    )
    or public.is_admin()
  );
create policy "admin manages documents"
  on public.documents for all
  using (public.is_admin()) with check (public.is_admin());

-- reports: autenticado denuncia; reporter ve o proprio; admin gerencia
create policy "authenticated user reports"
  on public.reports for insert with check (auth.uid() is not null and reporter_id = auth.uid());
create policy "reporter sees own reports"
  on public.reports for select using (reporter_id = auth.uid() or public.is_admin());
create policy "admin manages reports"
  on public.reports for all
  using (public.is_admin()) with check (public.is_admin());

-- ranking_scores: leitura publica; somente admin grava
create policy "ranking_scores public read"
  on public.ranking_scores for select using (true);
create policy "admin writes ranking_scores"
  on public.ranking_scores for all
  using (public.is_admin()) with check (public.is_admin());

-- notifications: somente o destinatario ve e marca como lida
create policy "user sees own notifications"
  on public.notifications for select using (profile_id = auth.uid() or public.is_admin());
create policy "user marks own read"
  on public.notifications for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "admin inserts notifications"
  on public.notifications for insert with check (public.is_admin());

-- audit_logs: somente admin le e grava
create policy "audit admin read"
  on public.audit_logs for select using (public.is_admin());
create policy "audit admin write"
  on public.audit_logs for insert with check (public.is_admin());

-- ===== RPCs de mensagens (Fase 6) =====

-- Cria conversa + participantes de forma atomica (inclui o usuario atual).
-- Reaproveita uma conversa 1:1 existente entre as duas pessoas.
drop function if exists public.create_conversation(uuid[]);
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

  select array_agg(distinct t.pid)
    into participant_ids
  from unnest(participant_ids) as t(pid)
  where t.pid is not null and t.pid <> v_uid;

  if participant_ids is null or array_length(participant_ids, 1) is null then
    raise exception 'select at least one other participant';
  end if;

  if exists (
    select 1
    from unnest(participant_ids) as t(pid)
    where not exists (select 1 from public.profiles p where p.id = t.pid)
  ) then
    raise exception 'participant not found';
  end if;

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

-- Marca como lidas as mensagens recebidas de uma conversa.
drop function if exists public.mark_conversation_read(uuid);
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

-- Realtime: publica messages para atualizacoes ao vivo.
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ===== Trigger: cria profile automaticamente quando usuario se cadastra no Supabase Auth =====
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_full_name text;
begin
  v_username := coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    'user_' || substr(replace(new.id::text, '-', ''), 1, 12)
  );
  v_full_name := coalesce(
    nullif(new.raw_user_meta_data->>'full_name', ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles(id, username, full_name)
  values (new.id, v_username, v_full_name);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Fim =====
-- Para promover alguem a administrador (somente para o responsavel do projeto):
--   update public.profiles set role = 'admin' where id = 'UUID_DO_USUARIO';
-- Isso deve ser feito pelo SQL Editor do Supabase com privilegios adequados.
