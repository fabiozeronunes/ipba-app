-- ==============================================================
-- CORREÇÃO RLS — rodar no SQL Editor do Supabase
-- Causa do erro: policy em "members" consultava a própria tabela
-- "members" (recursão infinita) e usava current_setting que o
-- app nunca seta. Substitui por helpers security definer + JWT.
-- Também adiciona os cargos presbitero e diakono como líderes.
-- ==============================================================

-- Helpers -----------------------------------------------------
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

-- Members -----------------------------------------------------
drop policy if exists "Members can read own profile" on members;
drop policy if exists "Leaders can manage members" on members;

create policy "Members can read own profile" on members
  for select using (email = public.app_email());

create policy "Leaders can manage members" on members
  for all using (public.is_leader()) with check (public.is_leader());

-- Prayer requests ---------------------------------------------
drop policy if exists "Members can manage own requests" on prayer_requests;
drop policy if exists "Leaders can view all requests" on prayer_requests;

create policy "Members can manage own requests" on prayer_requests
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all requests" on prayer_requests
  for select using (public.is_leader());

-- Worship services --------------------------------------------
drop policy if exists "Everyone can view services" on worship_services;
drop policy if exists "Leaders can manage services" on worship_services;

create policy "Everyone can view services" on worship_services
  for select using (true);

create policy "Leaders can manage services" on worship_services
  for all using (public.is_leader()) with check (public.is_leader());

-- Cells -------------------------------------------------------
drop policy if exists "Members can view own cell" on cells;
drop policy if exists "Leaders can manage cells" on cells;

create policy "Members can view own cell" on cells
  for select using (
    leader_id = (select id from members where email = public.app_email())
    or public.is_leader()
  );

create policy "Leaders can manage cells" on cells
  for all using (public.is_leader()) with check (public.is_leader());

-- Contributions ------------------------------------------------
drop policy if exists "Members can manage own contributions" on contributions;
drop policy if exists "Leaders can view all contributions" on contributions;

create policy "Members can manage own contributions" on contributions
  for all using (member_id = (select id from members where email = public.app_email()))
  with check (member_id = (select id from members where email = public.app_email()));

create policy "Leaders can view all contributions" on contributions
  for select using (public.is_leader());
