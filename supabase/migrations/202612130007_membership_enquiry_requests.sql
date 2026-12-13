-- Member enrolment enquiries. A request never activates a membership or records a payment.
create table if not exists public.membership_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  plan_id uuid not null references public.membership_plans(id) on delete restrict,
  location_id uuid not null references public.locations(id) on delete restrict,
  status text not null default 'new' check (status in ('new','reviewing','contacted','declined')),
  member_message text,
  staff_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists membership_requests_location_status_idx
  on public.membership_requests(location_id,status,created_at desc);
alter table public.membership_requests enable row level security;
drop policy if exists "membership_requests_member_read" on public.membership_requests;
create policy "membership_requests_member_read" on public.membership_requests
for select to authenticated using (user_id=auth.uid());
drop policy if exists "membership_requests_member_create" on public.membership_requests;
create policy "membership_requests_member_create" on public.membership_requests
for insert to authenticated with check (
  user_id=auth.uid()
  and status='new'
  and exists (
    select 1 from public.membership_plans p
    join public.role_assignments ra on ra.location_id=p.location_id
    where p.id=plan_id and p.location_id=membership_requests.location_id
      and p.is_active=true and ra.user_id=auth.uid() and ra.role='member'
  )
);
drop policy if exists "membership_requests_staff_read" on public.membership_requests;
create policy "membership_requests_staff_read" on public.membership_requests
for select to authenticated using (
  public.has_location_role(location_id,array['owner','management','reception','staff'])
);
drop policy if exists "membership_requests_staff_update" on public.membership_requests;
create policy "membership_requests_staff_update" on public.membership_requests
for update to authenticated
using (public.has_location_role(location_id,array['owner','management','reception','staff']))
with check (
  public.has_location_role(location_id,array['owner','management','reception','staff'])
  and status in ('new','reviewing','contacted','declined')
);
