create table if not exists public.workout_set_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.workout_exercises(id) on delete cascade,
  performed_on date not null default current_date,
  set_number integer not null check (set_number between 1 and 50),
  weight_kg numeric(6,2) not null default 0 check (weight_kg between 0 and 1000),
  reps integer not null check (reps between 1 and 1000),
  created_at timestamptz not null default now(),
  unique (member_id, exercise_id, performed_on, set_number)
);

create index if not exists workout_set_logs_exercise_idx on public.workout_set_logs (exercise_id);

alter table public.workout_set_logs enable row level security;
revoke all on public.workout_set_logs from anon, authenticated;
grant select, insert, delete on public.workout_set_logs to authenticated;

drop policy if exists "members read own sets" on public.workout_set_logs;
create policy "members read own sets" on public.workout_set_logs
  for select to authenticated using (member_id = (select auth.uid()));
drop policy if exists "members add own sets" on public.workout_set_logs;
create policy "members add own sets" on public.workout_set_logs
  for insert to authenticated with check (
    member_id = (select auth.uid())
    and exists (select 1 from public.workout_exercises e where e.id = exercise_id)
  );
drop policy if exists "members delete own sets" on public.workout_set_logs;
create policy "members delete own sets" on public.workout_set_logs
  for delete to authenticated using (member_id = (select auth.uid()));
