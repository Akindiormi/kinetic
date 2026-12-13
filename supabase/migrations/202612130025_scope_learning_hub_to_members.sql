-- Tighten Learning Hub visibility to members of the tutorial's gym location.
drop policy if exists "fitness_tutorials_read_published_or_team" on public.fitness_tutorials;
create policy "fitness_tutorials_read_published_or_team"
on public.fitness_tutorials for select to authenticated
using (
  (
    status = 'published'
    and exists (
      select 1 from public.role_assignments ra
      where ra.user_id = auth.uid()
        and ra.role = 'member'
        and (ra.location_id = fitness_tutorials.location_id or ra.location_id is null)
    )
  )
  or public.has_location_role(location_id, array['owner','management','trainer'])
);

drop policy if exists "tutorial_favorites_self_manage" on public.fitness_tutorial_favorites;
create policy "tutorial_favorites_self_manage"
on public.fitness_tutorial_favorites for all to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.fitness_tutorials t
    where t.id = tutorial_id and t.status = 'published'
      and exists (
        select 1 from public.role_assignments ra
        where ra.user_id = auth.uid()
          and ra.role = 'member'
          and (ra.location_id = t.location_id or ra.location_id is null)
      )
  )
);

drop policy if exists "tutorial_progress_self_manage" on public.fitness_tutorial_progress;
create policy "tutorial_progress_self_manage"
on public.fitness_tutorial_progress for all to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.fitness_tutorials t
    where t.id = tutorial_id and t.status = 'published'
      and exists (
        select 1 from public.role_assignments ra
        where ra.user_id = auth.uid()
          and ra.role = 'member'
          and (ra.location_id = t.location_id or ra.location_id is null)
      )
  )
);
