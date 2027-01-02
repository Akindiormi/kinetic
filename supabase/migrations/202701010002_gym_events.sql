create table if not exists public.gym_events (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  place text not null default '' check (char_length(place) <= 160),
  starts_at timestamptz not null,
  capacity integer not null default 20 check (capacity between 1 and 1000),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null
);
create table if not exists public.gym_event_signups (
  event_id uuid not null references public.gym_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (event_id, user_id)
);
alter table public.gym_events enable row level security;
alter table public.gym_event_signups enable row level security;
revoke all on public.gym_events, public.gym_event_signups from anon, authenticated;
grant select, insert, delete on public.gym_events to authenticated;
grant select, delete on public.gym_event_signups to authenticated;
grant execute on function public.can_see_gym(uuid) to authenticated;

drop policy if exists "see gym events" on public.gym_events;
create policy "see gym events" on public.gym_events for select to authenticated using (public.can_see_gym(location_id));
drop policy if exists "managers add events" on public.gym_events;
create policy "managers add events" on public.gym_events for insert to authenticated with check (public.has_location_role(location_id, array['owner','management']));
drop policy if exists "managers remove events" on public.gym_events;
create policy "managers remove events" on public.gym_events for delete to authenticated using (public.has_location_role(location_id, array['owner','management']));
drop policy if exists "own signups" on public.gym_event_signups;
create policy "own signups" on public.gym_event_signups for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "cancel own signup" on public.gym_event_signups;
create policy "cancel own signup" on public.gym_event_signups for delete to authenticated using (user_id = (select auth.uid()));

-- Joining goes through here so two people cannot take the last place.
create or replace function public.join_gym_event(target uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare ev public.gym_events;
begin
  select * into ev from public.gym_events where id = target for update;
  if auth.uid() is null or ev.id is null or not public.can_see_gym(ev.location_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if ev.starts_at <= now() then return 'closed'; end if;
  if exists (select 1 from public.gym_event_signups where event_id = target and user_id = auth.uid()) then return 'ok'; end if;
  if (select count(*) from public.gym_event_signups where event_id = target) >= ev.capacity then return 'full'; end if;
  insert into public.gym_event_signups(event_id, user_id) values (target, auth.uid());
  return 'ok';
end $$;

-- Everyone at the gym sees the count; only owners and managers see names.
create or replace function public.list_gym_events(target uuid)
returns table (id uuid, title text, details text, place text, starts_at timestamptz, capacity integer, going bigint, joined boolean, names text)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.id, e.title, e.details, e.place, e.starts_at, e.capacity, count(s.user_id),
    coalesce(bool_or(s.user_id = auth.uid()), false),
    case when public.has_location_role(target, array['owner','management']) then string_agg(coalesce(p.full_name, 'Member'), ', ' order by p.full_name) end
  from public.gym_events e
  left join public.gym_event_signups s on s.event_id = e.id
  left join public.profiles p on p.id = s.user_id
  where e.location_id = target and public.can_see_gym(target) and e.starts_at > now() - interval '1 day'
  group by e.id order by e.starts_at limit 50
$$;
revoke all on function public.join_gym_event(uuid), public.list_gym_events(uuid) from public, anon;
grant execute on function public.join_gym_event(uuid), public.list_gym_events(uuid) to authenticated;
