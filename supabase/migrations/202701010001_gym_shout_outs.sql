create table if not exists public.community_visibility (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  visible boolean not null default false,
  primary key (user_id, location_id)
);
alter table public.community_visibility enable row level security;
revoke all on public.community_visibility from anon, authenticated;
grant select, insert, update on public.community_visibility to authenticated;
drop policy if exists "own visibility" on public.community_visibility;
create policy "own visibility" on public.community_visibility for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.role_assignments r where r.user_id = (select auth.uid()) and r.location_id = community_visibility.location_id and r.role = 'member'));

create or replace function public.can_see_gym(target uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.has_location_role(target, array['owner','management','reception','staff'])
    or exists (select 1 from public.role_assignments where user_id = auth.uid() and location_id = target and role = 'member')
$$;

-- Only people who switched themselves on, and are still members, ever appear.
create or replace function public.visible_members(target uuid) returns table (id uuid, name text)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'Member')
  from public.community_visibility v join public.profiles p on p.id = v.user_id
  where v.location_id = target and v.visible
    and exists (select 1 from public.role_assignments r where r.user_id = v.user_id and r.location_id = target and r.role = 'member')
$$;

create or replace function public.gym_leaderboard(target uuid) returns table (name text, visits bigint, is_me boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.name, count(c.id), m.id = auth.uid()
  from public.visible_members(target) m
  join public.locations l on l.id = target
  join public.check_ins c on c.user_id = m.id and c.location_id = target
    and c.checked_in_at >= date_trunc('month', now() at time zone l.timezone) at time zone l.timezone
  where public.can_see_gym(target)
  group by m.id, m.name order by 2 desc, 1 limit 20
$$;

create or replace function public.gym_shout_outs(target uuid) returns table (name text, message text, happened date)
language sql stable security definer set search_path = public, pg_temp as $$
  with days as (
    select s.member_id, s.exercise_id, s.performed_on, max(s.weight_kg) as best
    from public.workout_set_logs s
    join public.workout_exercises e on e.id = s.exercise_id
    join public.workout_plans p on p.id = e.workout_plan_id and p.location_id = target
    where s.weight_kg > 0 group by 1, 2, 3
  ), records as (
    select d.*, max(best) over (partition by member_id, exercise_id order by performed_on rows between unbounded preceding and 1 preceding) as previous from days d
  ), weeks as (
    select distinct user_id, date_trunc('week', checked_in_at)::date as wk from public.check_ins where location_id = target
  ), runs as (
    select user_id, wk, wk - (row_number() over (partition by user_id order by wk))::int * 7 as run from weeks
  ), streaks as (
    select user_id, count(*) as length, max(wk) as latest from runs group by user_id, run
  )
  select * from (
    select m.name, 'New record on ' || e.name || ': ' || trim_scale(r.best) || ' kg', r.performed_on
    from records r join public.visible_members(target) m on m.id = r.member_id join public.workout_exercises e on e.id = r.exercise_id
    where r.previous is not null and r.best > r.previous and r.performed_on > current_date - 7
    union all
    select m.name, s.length || ' weeks in a row', s.latest
    from streaks s join public.visible_members(target) m on m.id = s.user_id
    where s.length >= 2 and s.latest >= date_trunc('week', now())::date - 7
  ) x(name, message, happened)
  where public.can_see_gym(target)
  order by happened desc limit 30
$$;

revoke all on function public.can_see_gym(uuid), public.visible_members(uuid), public.gym_leaderboard(uuid), public.gym_shout_outs(uuid) from public, anon, authenticated;
grant execute on function public.gym_leaderboard(uuid), public.gym_shout_outs(uuid) to authenticated;
