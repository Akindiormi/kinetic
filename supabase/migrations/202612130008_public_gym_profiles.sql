-- Public profile data is deliberately separate from private operational settings.
drop policy if exists "public_gym_profile_read" on public.gym_settings;
create policy "public_gym_profile_read" on public.gym_settings
for select to anon, authenticated
using (setting_key='public_profile');
