-- Church App Database Schema
-- Run these SQL commands in your Supabase SQL Editor

-- 1. Members table (usuários/membros da igreja)
create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  function_role text, -- 'pastor', 'membro', 'visitante', 'lider_celula'
  phone text,
  status text default 'ativo',
  permissions jsonb, -- acessos por usuário: {"prayer":true,"services":true,...} (null = usa padrão do cargo)
  created_at timestamp with time zone default timezone('utc'::text, now()),
  last_login timestamp with time zone
);

-- 2. Prayer requests table (pedidos de oração)
create table if not exists prayer_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id),
  title text not null,
  author_name text,
  description text,
  visibility text default 'publico', -- 'publico', 'admin'
  status text default 'aberto', -- 'aberto', 'respondido', 'fechado'
  created_at timestamp with time zone default timezone('utc'::text, now()),
  resolved_at timestamp with time zone
);

-- 3. Worship services table (cultos online e passados)
create table if not exists worship_services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date timestamp with time zone not null,
  type text default 'presencial', -- 'online', 'presencial', 'gravado'
  video_url text,
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 4. Cells table (células da igreja)
create table if not exists cells (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  leader_id uuid references members(id),
  meeting_day text, -- 'Segunda', 'Quarta', 'Sábado'
  meeting_time text, -- '19:30'
  address text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 5. Contributions table (dízimos e ofertas)
create table if not exists contributions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id),
  amount decimal(10,2) not null,
  type text default 'dízimo', -- 'dízimo', 'oferta', 'outro'
  date timestamp with time zone default timezone('utc'::text, now()),
  status text default 'pendente' -- 'pendente', 'confirmado'
);

-- Enable Row Level Security (RLS) for security
alter table members enable row level security;
alter table prayer_requests enable row level security;
alter table worship_services enable row level security;
alter table cells enable row level security;
alter table contributions enable row level security;

-- Create policies for role-based access
-- (corrigido: helpers security definer evitam recursão infinita em members,
--  e o email vem do JWT do Supabase — o app nunca seta app.current_user_email)

create or replace function public.app_email()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() ->> 'email', current_setting('app.current_user_email', true));
$$;

create or replace function public.is_leader()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(auth.jwt() -> 'user_metadata' ->> 'function_role', '')
      in ('pastor', 'admin', 'presbitero', 'diakono')
    or exists (
      select 1 from members
      where email = public.app_email()
        and function_role in ('pastor', 'admin', 'presbitero', 'diakono')
    );
$$;

revoke execute on function public.app_email() from public;
grant execute on function public.app_email() to anon, authenticated;
revoke execute on function public.is_leader() from public;
grant execute on function public.is_leader() to anon, authenticated;

-- Members: leem o próprio perfil; líderes (pastor/admin/presbítero/diácono) gerenciam todos
drop policy if exists "Members can read own profile" on members;
drop policy if exists "Leaders can manage members" on members;

create policy "Members can read own profile" on members
  for select using (email = public.app_email());

create policy "Leaders can manage members" on members
  for all using (public.is_leader()) with check (public.is_leader());

-- Prayer requests: members can CRUD their own, leaders can see all
drop policy if exists "Members can manage own requests" on prayer_requests;
drop policy if exists "Leaders can view all requests" on prayer_requests;

create policy "Members can manage own requests" on prayer_requests
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all requests" on prayer_requests
  for select using (public.is_leader());

drop policy if exists "Everyone can view public requests" on prayer_requests;
create policy "Everyone can view public requests" on prayer_requests
  for select using (coalesce(visibility, 'publico') = 'publico');

-- Worship services: everyone can read, leaders can manage
drop policy if exists "Everyone can view services" on worship_services;
drop policy if exists "Leaders can manage services" on worship_services;

create policy "Everyone can view services" on worship_services
  for select using (true);

create policy "Leaders can manage services" on worship_services
  for all using (public.is_leader()) with check (public.is_leader());

-- Cells: members can view their cell, leaders can manage
drop policy if exists "Members can view own cell" on cells;
drop policy if exists "Leaders can manage cells" on cells;

create policy "Members can view own cell" on cells
  for select using (
    leader_id = (select id from members where email = public.app_email())
    or public.is_leader()
  );

create policy "Leaders can manage cells" on cells
  for all using (public.is_leader()) with check (public.is_leader());

-- Contributions: members can view/manage own, leaders can see all
drop policy if exists "Members can manage own contributions" on contributions;
drop policy if exists "Leaders can view all contributions" on contributions;

create policy "Members can manage own contributions" on contributions
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all contributions" on contributions
  for select using (public.is_leader());
-- ==============================================================
-- EXCLUSÃO DE CONTA (tela de Perfil -> Excluir Minha Conta)
-- Rodar este trecho no SQL Editor do Supabase
-- ==============================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Não autenticado';
  end if;

  delete from prayer_requests where member_id = uid;
  delete from contributions where member_id = uid;
  delete from cells where leader_id = uid;
  delete from members where id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ==============================================================
-- ACESSOS POR CADASTRO (tela de Membros -> botão "Acessos")
-- Rodar no SQL Editor do Supabase
-- ==============================================================
alter table members add column if not exists permissions jsonb;

-- ==============================================================
-- INFORMATIVOS E EVENTOS (Home + menu Eventos)
-- Rodar este bloco no SQL Editor do Supabase
-- ==============================================================

-- Informativos (anúncios da igreja)
create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  created_at timestamp with time zone default timezone('utc', now())
);

alter table announcements enable row level security;

drop policy if exists "Everyone can view announcements" on announcements;
create policy "Everyone can view announcements" on announcements
  for select using (true);

drop policy if exists "Leaders can manage announcements" on announcements;
create policy "Leaders can manage announcements" on announcements
  for all using (public.is_leader()) with check (public.is_leader());

-- Eventos
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date timestamp with time zone not null,
  location text,
  description text,
  banner_url text,
  cep text,
  rua text,
  numero text,
  bairro text,
  cidade text,
  estado text,
  created_at timestamp with time zone default timezone('utc', now())
);

alter table events enable row level security;

drop policy if exists "Everyone can view events" on events;
create policy "Everyone can view events" on events
  for select using (true);

drop policy if exists "Leaders can manage events" on events;
drop policy if exists "Admins can manage events" on events;
create policy "Admins can manage events" on events
  for all using (
    coalesce(auth.jwt() -> 'user_metadata' ->> 'function_role', '') = 'admin'
    or exists (
      select 1 from members
      where email = public.app_email() and function_role = 'admin'
    )
  ) with check (
    coalesce(auth.jwt() -> 'user_metadata' ->> 'function_role', '') = 'admin'
    or exists (
      select 1 from members
      where email = public.app_email() and function_role = 'admin'
    )
  );
