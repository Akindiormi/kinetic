-- Coach-reviewed workout library and member assignments, including away-from-gym plans.
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 140),
  description text,
  activity_type text not null default 'general',
  difficulty text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced','all_levels')),
  duration_minutes integer not null default 30 check (duration_minutes between 5 and 240),
  away_friendly boolean not null default false,
  equipment_needed jsonb not null default '[]'::jsonb,
  safety_notes text not null,
  is_published boolean not null default false,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_published or (reviewed_by is not null and reviewed_at is not null))
);

create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_plan_id uuid not null references public.workout_plans(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  instructions text,
  sets integer check (sets is null or sets between 1 and 30),
  reps text,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 7200),
  rest_seconds integer check (rest_seconds is null or rest_seconds between 0 and 3600),
  sort_order integer not null default 0
);

create table if not exists public.member_workout_assignments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  workout_plan_id uuid not null references public.workout_plans(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  starts_on date not null default current_date,
  status text not null default 'active' check (status in ('active','completed','paused')),
  member_notes text,
  created_at timestamptz not null default now(),
  unique(member_id, workout_plan_id, starts_on)
);

alter table public.workout_plans enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.member_workout_assignments enable row level security;

create policy "workout_plans_published_read" on public.workout_plans
for select to authenticated using (
  is_published
  or public.has_location_role(location_id, array['owner','management','trainer'])
);

create policy "workout_plans_coach_insert" on public.workout_plans
for insert to authenticated with check (
  public.has_location_role(location_id, array['owner','management','trainer'])
  and created_by = auth.uid()
  and is_published = false
);

create policy "workout_plans_coach_update" on public.workout_plans
for update to authenticated
using (public.has_location_role(location_id, array['owner','management','trainer']))
with check (public.has_location_role(location_id, array['owner','management','trainer']));

create policy "workout_exercises_read" on public.workout_exercises
for select to authenticated using (
  exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id)
);

create policy "workout_exercises_coach_manage" on public.workout_exercises
for all to authenticated
using (exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id and public.has_location_role(wp.location_id,array['owner','management','trainer'])))
with check (exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id and public.has_location_role(wp.location_id,array['owner','management','trainer'])));

create policy "member_workouts_self_read" on public.member_workout_assignments
for select to authenticated using (member_id=auth.uid() or assigned_by=auth.uid()
  or exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id and public.has_location_role(wp.location_id,array['owner','management','trainer'])));

create policy "member_workouts_coach_assign" on public.member_workout_assignments
for insert to authenticated with check (
  assigned_by=auth.uid()
  and exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id and wp.is_published
    and public.has_location_role(wp.location_id,array['owner','management','trainer']))
);

create policy "member_workouts_member_update" on public.member_workout_assignments
for update to authenticated using (member_id=auth.uid())
with check (member_id=auth.uid());


-- Publishing must identify the authenticated coach who performed the review.
drop policy if exists "workout_plans_coach_update" on public.workout_plans;
create policy "workout_plans_coach_update" on public.workout_plans
for update to authenticated
using (public.has_location_role(location_id, array['owner','management','trainer']))
with check (
  public.has_location_role(location_id, array['owner','management','trainer'])
  and (not is_published or (reviewed_by = auth.uid() and reviewed_at is not null))
);

-- A coach can assign only published plans to member accounts at the same location (or global member accounts).
drop policy if exists "member_workouts_coach_assign" on public.member_workout_assignments;
create policy "member_workouts_coach_assign" on public.member_workout_assignments
for insert to authenticated with check (
  assigned_by=auth.uid()
  and exists (
    select 1 from public.workout_plans wp
    where wp.id=workout_plan_id and wp.is_published
      and public.has_location_role(wp.location_id,array['owner','management','trainer'])
      and exists (
        select 1 from public.role_assignments ra
        where ra.user_id=member_id and ra.role='member'
          and (ra.location_id=wp.location_id or ra.location_id is null)
      )
  )
);

drop policy if exists "member_workouts_member_update" on public.member_workout_assignments;
create policy "member_workouts_member_update" on public.member_workout_assignments
for update to authenticated
using (member_id=auth.uid())
with check (
  member_id=auth.uid()
  and exists(select 1 from public.workout_plans wp where wp.id=workout_plan_id and wp.is_published)
);


-- Assign a published plan by member email without exposing auth.users to the client.
create or replace function public.assign_workout_to_member(p_workout_plan_id uuid, p_member_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_location_id uuid;
  v_member_id uuid;
  v_assignment_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select location_id into v_location_id from public.workout_plans
  where id=p_workout_plan_id and is_published;
  if v_location_id is null then raise exception 'Published workout not found'; end if;
  if not public.has_location_role(v_location_id,array['owner','management','trainer']) then
    raise exception 'Not allowed to assign workouts at this location';
  end if;
  select u.id into v_member_id
  from auth.users u
  join public.role_assignments ra on ra.user_id=u.id
  where lower(u.email)=lower(trim(p_member_email))
    and ra.role='member'
    and (ra.location_id=v_location_id or ra.location_id is null)
  limit 1;
  if v_member_id is null then raise exception 'Member account not found at this location'; end if;
  insert into public.member_workout_assignments(member_id,workout_plan_id,assigned_by)
  values(v_member_id,p_workout_plan_id,auth.uid())
  on conflict(member_id,workout_plan_id,starts_on) do update set status='active',assigned_by=auth.uid()
  returning id into v_assignment_id;
  return v_assignment_id;
end;
$$;
revoke all on function public.assign_workout_to_member(uuid,text) from public;
grant execute on function public.assign_workout_to_member(uuid,text) to authenticated;
