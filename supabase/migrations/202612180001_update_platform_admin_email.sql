-- Update the single approved KINETIC platform administrator.
-- The previous approved address is explicitly de-authorized.
begin;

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

delete from public.role_assignments ra
using auth.users u
where ra.user_id = u.id
  and ra.role = 'platform_admin'
  and lower(coalesce(u.email, '')) = 'adminkinetic@gmail.com';

insert into public.role_assignments (user_id, location_id, role)
select id, null, 'platform_admin'
from auth.users
where lower(coalesce(email, '')) = 'adminkinetic001@gmail.com'
on conflict (user_id, location_id, role) do nothing;

commit;
