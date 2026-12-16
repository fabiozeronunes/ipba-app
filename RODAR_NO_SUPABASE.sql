-- ==============================================================
-- RODAR UMA ÚNICA VEZ NO SQL EDITOR DO SUPABASE
-- Corrige: permission denied for function app_email (42501),
-- tabelas announcements/events ausentes (Feed indisponível),
-- coluna permissions, excluir conta e vídeo de exemplo da Home.
-- Tudo idempotente: pode rodar de novo sem quebrar.
-- ==============================================================

-- 1) Helpers RLS (evita recursão em members) ------------------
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

-- 2) Policies members ------------------------------------------
drop policy if exists "Members can read own profile" on members;
drop policy if exists "Leaders can manage members" on members;

create policy "Members can read own profile" on members
  for select using (email = public.app_email());

create policy "Leaders can manage members" on members
  for all using (public.is_leader()) with check (public.is_leader());

-- 3) Policies prayer_requests ----------------------------------
drop policy if exists "Members can manage own requests" on prayer_requests;
drop policy if exists "Leaders can view all requests" on prayer_requests;

create policy "Members can manage own requests" on prayer_requests
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all requests" on prayer_requests
  for select using (public.is_leader());

-- Pedidos públicos visíveis a todos (reservados só pra líderes)
drop policy if exists "Everyone can view public requests" on prayer_requests;
create policy "Everyone can view public requests" on prayer_requests
  for select using (coalesce(visibility, 'publico') = 'publico');

-- 3b) Nome e visibilidade do pedido ---------------------------
alter table prayer_requests add column if not exists author_name text;
alter table prayer_requests add column if not exists visibility text default 'publico';

-- 4) Policies worship_services ---------------------------------
drop policy if exists "Everyone can view services" on worship_services;
drop policy if exists "Leaders can manage services" on worship_services;

create policy "Everyone can view services" on worship_services
  for select using (true);

create policy "Leaders can manage services" on worship_services
  for all using (public.is_leader()) with check (public.is_leader());

-- 5) Policies cells --------------------------------------------
drop policy if exists "Members can view own cell" on cells;
drop policy if exists "Leaders can manage cells" on cells;

create policy "Members can view own cell" on cells
  for select using (
    leader_id = (select id from members where email = public.app_email())
    or public.is_leader()
  );

create policy "Leaders can manage cells" on cells
  for all using (public.is_leader()) with check (public.is_leader());

-- 6) Policies contributions ------------------------------------
drop policy if exists "Members can manage own contributions" on contributions;
drop policy if exists "Leaders can view all contributions" on contributions;

create policy "Members can manage own contributions" on contributions
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all contributions" on contributions
  for select using (public.is_leader());

-- 7) Excluir minha conta (tela Perfil) -------------------------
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

-- 8) Acessos por cadastro (tela Membros) -----------------------
-- Celphone será do tipo text para aceitar formatos como (99) 99999-9999
alter table members drop column if exists cellphone;
alter table members add column if not exists cellphone text;

-- 9) Informativos (Home) ---------------------------------------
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

-- 10) Eventos (menu Eventos) -----------------------------------
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date timestamp with time zone not null,
  location text,
  description text,
  created_at timestamp with time zone default timezone('utc', now())
);

alter table events add column if not exists banner_url text;
alter table events add column if not exists cep text;
alter table events add column if not exists rua text;
alter table events add column if not exists numero text;
alter table events add column if not exists bairro text;
alter table events add column if not exists cidade text;
alter table events add column if not exists estado text;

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

-- 11) Vídeo de exemplo na Home (ID YouTube verificado) ---------
insert into worship_services (title, date, type, video_url, description)
select
  'Culto de Exemplo - Louvor',
  now(),
  'gravado',
  'https://www.youtube.com/watch?v=FH-ImSBEcK8',
  'Vídeo de exemplo para testar a tela Home.'
where not exists (
  select 1 from worship_services
  where video_url like '%FH-ImSBEcK8%'
);

-- 12) Evento de exemplo: Cantata de Natal 2026 ----------------
insert into events (title, event_date, location, description)
select
  'Cantata de Natal 2026',
  timezone('America/Sao_Paulo', timestamp '2026-12-20 19:00'),
  null,
  'Cantata de Natal — coro, orquestra e convidados. Venha com a família!'
where not exists (
  select 1 from events where title = 'Cantata de Natal 2026'
);

-- FIM. Voltar ao app: feed, membros e eventos devem funcionar.
