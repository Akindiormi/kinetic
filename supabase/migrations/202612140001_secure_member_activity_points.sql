-- Keep engagement points server-authored. Members may read their own
-- activity history, but cannot insert or mutate point records directly.
drop policy if exists activity_events_self_insert on public.member_activity_events;

revoke insert, update, delete on table public.member_activity_events
  from public, anon, authenticated;

create or replace function public.record_community_post_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.member_activity_events(member_id, activity_type, source_id, points)
  values (new.author_id, 'community_post', new.id, 2)
  on conflict (member_id, activity_type, source_id) do nothing;

  return new;
end;
$$;

drop trigger if exists community_post_activity_record on public.community_posts;
create trigger community_post_activity_record
after insert on public.community_posts
for each row execute function public.record_community_post_activity();

create or replace function public.record_challenge_join_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.member_activity_events(member_id, activity_type, source_id, points)
  values (new.member_id, 'challenge_joined', new.challenge_id, 3)
  on conflict (member_id, activity_type, source_id) do nothing;

  return new;
end;
$$;

drop trigger if exists challenge_join_activity_record on public.member_challenge_entries;
create trigger challenge_join_activity_record
after insert on public.member_challenge_entries
for each row execute function public.record_challenge_join_activity();

revoke all on function public.record_community_post_activity() from public, anon, authenticated;
revoke all on function public.record_challenge_join_activity() from public, anon, authenticated;

-- Harden the earlier engagement triggers as well: SECURITY DEFINER functions
-- must not resolve objects through a writable schema search path.
alter function public.record_workout_activity() set search_path = '';
alter function public.record_food_activity() set search_path = '';
revoke all on function public.record_workout_activity() from public, anon, authenticated;
revoke all on function public.record_food_activity() from public, anon, authenticated;
