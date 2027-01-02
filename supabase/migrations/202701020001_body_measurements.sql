create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,1) check (weight_kg between 20 and 400),
  waist_cm numeric(5,1) check (waist_cm between 30 and 300),
  check (weight_kg is not null or waist_cm is not null),
  unique (user_id, measured_on)
);
alter table public.body_measurements enable row level security;
revoke all on public.body_measurements from anon, authenticated;
grant select, insert, update, delete on public.body_measurements to authenticated;
drop policy if exists "only my measurements" on public.body_measurements;
create policy "only my measurements" on public.body_measurements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
