-- Public visitor leads for free-trial requests and general enquiries.
-- Leads are location-scoped; public visitors can submit but cannot read or modify them.
create table if not exists public.public_leads (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete restrict,
  request_type text not null check (request_type in ('free_trial','general_enquiry')),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (char_length(trim(email)) between 5 and 254),
  phone text check (phone is null or char_length(trim(phone)) <= 40),
  message text check (message is null or char_length(message) <= 1200),
  status text not null default 'new' check (status in ('new','reviewing','contacted','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists public_leads_location_status_created_idx
  on public.public_leads(location_id,status,created_at desc);
alter table public.public_leads enable row level security;

drop policy if exists "public_leads_visitor_insert" on public.public_leads;
create policy "public_leads_visitor_insert" on public.public_leads
for insert to anon, authenticated
with check (
  status = 'new'
  and exists (
    select 1 from public.locations l
    join public.gym_settings gs on gs.location_id = l.id
    where l.id = public_leads.location_id
      and l.is_active = true
      and gs.setting_key = 'public_profile'
      and gs.setting_value->>'published' = 'true'
  )
);

drop policy if exists "public_leads_staff_read" on public.public_leads;
create policy "public_leads_staff_read" on public.public_leads
for select to authenticated
using (public.has_location_role(location_id,array['owner','management','reception','staff']));

create or replace function public.update_public_lead_status(p_lead_id uuid,p_status text)
returns void language plpgsql security definer set search_path = public
as $$
declare lead_location_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status not in ('new','reviewing','contacted','closed') then raise exception 'Invalid lead status'; end if;
  select location_id into lead_location_id from public.public_leads where id=p_lead_id;
  if lead_location_id is null then raise exception 'Lead not found'; end if;
  if not public.has_location_role(lead_location_id,array['owner','management','reception','staff']) then
    raise exception 'You are not allowed to update this lead';
  end if;
  update public.public_leads set status=p_status,updated_at=now() where id=p_lead_id;
end;
$$;
revoke all on function public.update_public_lead_status(uuid,text) from public;
grant execute on function public.update_public_lead_status(uuid,text) to authenticated;
