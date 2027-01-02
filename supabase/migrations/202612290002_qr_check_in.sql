-- Rotating QR check-in. Applied to staging on 2026-12-29.
create table if not exists public.check_in_keys (
  location_id uuid primary key references public.locations(id) on delete cascade,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
alter table public.check_in_keys enable row level security;
revoke all on public.check_in_keys from anon, authenticated;

create or replace function public.check_in_code(target uuid, slot bigint) returns text
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select left(encode(extensions.hmac(target::text || ':' || slot, k.secret, 'sha256'), 'hex'), 32) from public.check_in_keys k where k.location_id = target
$$;
revoke all on function public.check_in_code(uuid, bigint) from public, anon, authenticated;

create or replace function public.get_check_in_code(target uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.has_location_role(target, array['owner','management','reception','staff']) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.policy_settings where location_id = target and policy_key = 'check_in' and enabled and configuration->'enabled_methods' ? 'qr') then return null; end if;
  insert into public.check_in_keys(location_id) values (target) on conflict do nothing;
  return public.check_in_code(target, floor(extract(epoch from now()) / 60)::bigint);
end $$;

create or replace function public.check_in_with_code(target uuid, code text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); slot bigint := floor(extract(epoch from now()) / 60)::bigint;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.policy_settings where location_id = target and policy_key = 'check_in' and enabled and configuration->'enabled_methods' ? 'qr') then return 'off'; end if;
  if code is null or not coalesce(code = public.check_in_code(target, slot) or code = public.check_in_code(target, slot - 1), false) then return 'expired'; end if;
  if not exists (select 1 from public.role_assignments where user_id = me and location_id = target and role = 'member') then return 'not_member'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text || target::text));
  if exists (select 1 from public.check_ins where user_id = me and location_id = target and checked_in_at > now() - interval '3 hours') then return 'already'; end if;
  insert into public.check_ins(user_id, location_id, method) values (me, target, 'qr');
  return 'ok';
end $$;

revoke all on function public.get_check_in_code(uuid), public.check_in_with_code(uuid, text) from public, anon;
grant execute on function public.get_check_in_code(uuid), public.check_in_with_code(uuid, text) to authenticated;
