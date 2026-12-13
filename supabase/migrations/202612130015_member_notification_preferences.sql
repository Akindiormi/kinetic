-- Member notification channel preferences and auditable opt-in evidence.
create table if not exists public.member_notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email_enabled boolean not null default true,
  sms_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.member_notification_preferences enable row level security;
drop policy if exists "notification_preferences_self_read" on public.member_notification_preferences;
create policy "notification_preferences_self_read" on public.member_notification_preferences
for select to authenticated using (user_id = auth.uid());
drop policy if exists "notification_preferences_self_insert" on public.member_notification_preferences;
create policy "notification_preferences_self_insert" on public.member_notification_preferences
for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "notification_preferences_self_update" on public.member_notification_preferences;
create policy "notification_preferences_self_update" on public.member_notification_preferences
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create index if not exists consents_user_type_recorded_idx
  on public.consents(user_id, consent_type, recorded_at desc);
