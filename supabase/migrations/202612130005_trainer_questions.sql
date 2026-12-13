-- Member-to-trainer support requests with location-scoped access.
create table if not exists public.trainer_questions (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (length(trim(subject)) between 3 and 140),
  message text not null check (length(trim(message)) between 5 and 4000),
  status text not null default 'new' check (status in ('new','in_progress','answered','closed')),
  response text,
  responded_by uuid references public.profiles(id) on delete set null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trainer_questions_location_status_idx
  on public.trainer_questions(location_id,status,created_at desc);
create index if not exists trainer_questions_member_created_idx
  on public.trainer_questions(member_id,created_at desc);
alter table public.trainer_questions enable row level security;

create policy "trainer_questions_member_read" on public.trainer_questions
for select to authenticated using (member_id=auth.uid());
create policy "trainer_questions_staff_read" on public.trainer_questions
for select to authenticated using (
  public.has_location_role(location_id,array['owner','management','trainer'])
);
create policy "trainer_questions_member_create" on public.trainer_questions
for insert to authenticated with check (
  member_id=auth.uid()
  and exists (
    select 1 from public.role_assignments ra
    where ra.user_id=auth.uid() and ra.role='member'
      and (ra.location_id=trainer_questions.location_id or ra.location_id is null)
  )
);
create policy "trainer_questions_staff_update" on public.trainer_questions
for update to authenticated
using (public.has_location_role(location_id,array['owner','management','trainer']))
with check (public.has_location_role(location_id,array['owner','management','trainer']));
