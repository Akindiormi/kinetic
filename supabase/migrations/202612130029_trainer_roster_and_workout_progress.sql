-- Trainer client roster and member workout completion history.
create table if not exists public.member_workout_sessions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.member_workout_assignments(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  completed_at timestamptz not null default now(),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 600),
  effort_rating integer check (effort_rating is null or effort_rating between 1 and 10),
  notes text check (notes is null or length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists member_workout_sessions_member_time_idx
  on public.member_workout_sessions(member_id, completed_at desc);
create index if not exists member_workout_sessions_assignment_time_idx
  on public.member_workout_sessions(assignment_id, completed_at desc);

alter table public.member_workout_sessions enable row level security;

create policy "member_workout_sessions_member_read"
on public.member_workout_sessions for select to authenticated
using (member_id = auth.uid());

create policy "member_workout_sessions_trainer_read"
on public.member_workout_sessions for select to authenticated
using (
  exists (
    select 1
    from public.member_workout_assignments mwa
    join public.workout_plans wp on wp.id = mwa.workout_plan_id
    where mwa.id = assignment_id
      and mwa.member_id = member_workout_sessions.member_id
      and mwa.assigned_by = auth.uid()
      and public.has_location_role(wp.location_id, array['trainer'])
  )
);

create policy "member_workout_sessions_member_insert"
on public.member_workout_sessions for insert to authenticated
with check (
  member_id = auth.uid()
  and exists (
    select 1 from public.member_workout_assignments mwa
    where mwa.id = assignment_id
      and mwa.member_id = auth.uid()
      and mwa.status = 'active'
  )
);

create or replace function public.list_trainer_members()
returns table(
  member_id uuid,
  full_name text,
  email text,
  active_workouts bigint,
  completed_sessions bigint,
  last_session_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.role_assignments
    where user_id = auth.uid() and role = 'trainer'
  ) then raise exception 'Trainer access required'; end if;

  return query
  with trainer_assignments as (
    select mwa.id, mwa.member_id, mwa.status
    from public.member_workout_assignments mwa
    join public.workout_plans wp on wp.id = mwa.workout_plan_id
    where mwa.assigned_by = auth.uid()
      and public.has_location_role(wp.location_id, array['trainer'])
  ),
  roster as (
    select ta.member_id,
      count(*) filter (where ta.status = 'active')::bigint as active_workouts
    from trainer_assignments ta
    group by ta.member_id
  ),
  progress as (
    select mws.member_id, count(*)::bigint as completed_sessions, max(mws.completed_at) as last_session_at
    from public.member_workout_sessions mws
    join trainer_assignments ta on ta.id = mws.assignment_id
    group by mws.member_id
  )
  select r.member_id,
    coalesce(nullif(p.full_name, ''), 'Member')::text,
    coalesce(u.email, '')::text,
    r.active_workouts,
    coalesce(pr.completed_sessions, 0)::bigint,
    pr.last_session_at
  from roster r
  join public.profiles p on p.id = r.member_id
  join auth.users u on u.id = r.member_id
  left join progress pr on pr.member_id = r.member_id
  order by coalesce(nullif(p.full_name, ''), 'Member');
end;
$$;

revoke all on function public.list_trainer_members() from public;
grant execute on function public.list_trainer_members() to authenticated;
