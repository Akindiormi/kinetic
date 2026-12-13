-- Trainers may read only sessions explicitly assigned to them.
drop policy if exists "sessions_public_schedule_read" on public.class_sessions;

create policy "sessions_public_schedule_read" on public.class_sessions
for select using (
  exists (
    select 1 from public.classes c
    where c.id = class_id and c.is_active = true
  )
  or exists (
    select 1 from public.classes c
    where c.id = class_id
      and public.has_location_role(c.location_id, array['management','owner','reception','staff'])
  )
);

create policy "trainer_assigned_sessions_read" on public.class_sessions
for select to authenticated using (
  coach_id = auth.uid()
  and exists (
    select 1 from public.classes c
    where c.id = class_id
      and public.has_location_role(c.location_id, array['trainer'])
  )
);
