-- KINETIC platform-wide administrator access.
-- The platform owner role is provisioned by the Auth-user trigger for the
-- exact approved email. A clean migration must not require an Auth user to
-- exist yet; local CI and new environments apply migrations before users exist.

begin;

alter table public.role_assignments
  drop constraint if exists role_assignments_role_check;

alter table public.role_assignments
  add constraint role_assignments_role_check
  check (role in ('member','trainer','reception','staff','management','owner','platform_admin'));

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.role_assignments ra
    where ra.user_id = (select auth.uid())
      and ra.role = 'platform_admin'
      and ra.location_id is null
  );
$fn$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.has_location_role(target_location uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.role_assignments ra
      where ra.user_id = (select auth.uid())
        and ra.role = any(allowed_roles)
        and (
          ra.location_id = target_location
          or (ra.location_id is null and ra.role <> 'member')
        )
    );
$fn$;

revoke all on function public.has_location_role(uuid, text[]) from public;
grant execute on function public.has_location_role(uuid, text[]) to anon, authenticated;

-- Provision only the single, explicitly approved email address.
-- Auth users cannot obtain a session until Supabase's email verification flow
-- succeeds. The trigger also handles environments where the account is created
-- after migrations have already been applied.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  assigned_role text;
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.phone, '')
  )
  on conflict (id) do nothing;

  assigned_role := case
    when lower(coalesce(new.email, '')) = 'adminkinetic001@gmail.com'
      then 'platform_admin'
    else 'member'
  end;

  insert into public.role_assignments (user_id, location_id, role)
  values (new.id, null, assigned_role)
  on conflict (user_id, location_id, role) do nothing;

  return new;
end;
$fn$;

-- Backfill the approved account if it already exists; zero matches is valid
-- during a fresh environment bootstrap. Never elevate any other email.
insert into public.role_assignments (user_id, location_id, role)
select id, null, 'platform_admin'
from auth.users
where lower(coalesce(email, '')) = 'adminkinetic001@gmail.com'
on conflict (user_id, location_id, role) do nothing;

-- Grant the platform administrator read access only to the records used by
-- the initial global overview. Do not add blanket FOR ALL policies: they can
-- bypass table-specific write restrictions and expose private records.
do $fn$
declare
  target_table text;
begin
  foreach target_table in array array['locations','profiles','classes','memberships']
  loop
    if exists (
      select 1
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = target_table
        and c.relkind in ('r','p')
        and c.relrowsecurity
    ) then
      execute pg_catalog.format(
        'drop policy if exists %I on public.%I',
        'platform_admin_overview_read',
        target_table
      );
      execute pg_catalog.format(
        'create policy %I on public.%I for select to authenticated using (public.is_platform_admin())',
        'platform_admin_overview_read',
        target_table
      );
    end if;
  end loop;
end;
$fn$;

commit;
