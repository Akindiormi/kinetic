-- KINETIC platform-wide administrator access.
-- This migration is the reviewed bootstrap for the verified platform owner account.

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
set search_path = ''
as $$
  select exists (
    select 1
    from public.role_assignments ra
    where ra.user_id = (select auth.uid())
      and ra.role = 'platform_admin'
      and ra.location_id is null
  );
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.has_location_role(target_location uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.role_assignments ra
      where ra.user_id = (select auth.uid())
        and ra.role = any(allowed_roles)
        and (ra.location_id = target_location or ra.location_id is null)
    );
$$;

revoke all on function public.has_location_role(uuid, text[]) from public;
grant execute on function public.has_location_role(uuid, text[]) to anon, authenticated;

-- Fail closed unless exactly one confirmed account matches the approved admin email.
do $$
declare
  target_user_id uuid;
  matched_count integer;
begin
  select count(*), (array_agg(id))[1]
    into matched_count, target_user_id
  from auth.users
  where lower(email) = lower('adminkinetic@gmail.com')
    and email_confirmed_at is not null;

  if matched_count <> 1 then
    raise exception 'Expected exactly one confirmed KINETIC platform admin account; found %', matched_count;
  end if;

  insert into public.role_assignments (user_id, location_id, role)
  values (target_user_id, null, 'platform_admin')
  on conflict (user_id, location_id, role) do nothing;
end;
$$;

-- Global platform-admin policy on every currently RLS-enabled public table.
do $$
declare
  target_table record;
begin
  for target_table in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r','p')
      and c.relrowsecurity
  loop
    execute format(
      'drop policy if exists %I on public.%I',
      'platform_admin_full_access',
      target_table.relname
    );
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin())',
      'platform_admin_full_access',
      target_table.relname
    );
  end loop;
end;
$$;

commit;
