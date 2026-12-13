-- Member engagement: activity history, challenges, community and web-push subscriptions.
create table if not exists public.member_activity_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  activity_type text not null check(activity_type in ('workout_completed','food_logged','challenge_joined','community_post')),
  source_id uuid,
  points integer not null default 0 check(points between 0 and 100),
  occurred_at timestamptz not null default now(),
  unique(member_id,activity_type,source_id)
);
create index if not exists member_activity_member_time_idx on public.member_activity_events(member_id,occurred_at desc);

create table if not exists public.member_challenges (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title text not null check(char_length(trim(title)) between 3 and 120),
  description text not null,
  challenge_type text not null check(challenge_type in ('workouts','food_logs','streak_days')),
  target_count integer not null check(target_count between 1 and 365),
  starts_on date not null,
  ends_on date not null,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check(ends_on>=starts_on)
);
create table if not exists public.member_challenge_entries (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.member_challenges(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(challenge_id,member_id)
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(trim(body)) between 1 and 1200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(trim(body)) between 1 and 600),
  created_at timestamptz not null default now()
);

create table if not exists public.member_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth_secret text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(member_id,endpoint)
);

alter table public.member_activity_events enable row level security;
alter table public.member_challenges enable row level security;
alter table public.member_challenge_entries enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.member_push_subscriptions enable row level security;

create policy "activity_events_self_or_coach_read" on public.member_activity_events for select to authenticated
using(member_id=auth.uid() or exists(
 select 1 from public.member_workout_assignments mwa join public.workout_plans wp on wp.id=mwa.workout_plan_id
 where mwa.member_id=member_activity_events.member_id and mwa.assigned_by=auth.uid()
 and public.has_location_role(wp.location_id,array['trainer','management','owner'])
));
create policy "activity_events_self_insert" on public.member_activity_events for insert to authenticated
with check(member_id=auth.uid());

create policy "challenges_published_read" on public.member_challenges for select to authenticated
using(is_published and exists(select 1 from public.role_assignments ra where ra.user_id=auth.uid() and ra.role='member' and (ra.location_id=member_challenges.location_id or ra.location_id is null))
 or public.has_location_role(location_id,array['owner','management','trainer']));
create policy "challenges_coach_manage" on public.member_challenges for all to authenticated
using(public.has_location_role(location_id,array['owner','management','trainer']))
with check(public.has_location_role(location_id,array['owner','management','trainer']) and created_by=auth.uid());
create policy "challenge_entries_self_read" on public.member_challenge_entries for select to authenticated using(member_id=auth.uid());
create policy "challenge_entries_self_join" on public.member_challenge_entries for insert to authenticated
with check(member_id=auth.uid() and exists(select 1 from public.member_challenges c join public.role_assignments ra on ra.user_id=auth.uid() where c.id=challenge_id and c.is_published and ra.role='member' and (ra.location_id=c.location_id or ra.location_id is null)));
create policy "community_posts_location_read" on public.community_posts for select to authenticated
using(public.has_location_role(location_id,array['member','trainer','management','owner']));
create policy "community_posts_member_insert" on public.community_posts for insert to authenticated
with check(author_id=auth.uid() and public.has_location_role(location_id,array['member']));
create policy "community_posts_author_update" on public.community_posts for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
create policy "community_posts_author_delete" on public.community_posts for delete to authenticated using(author_id=auth.uid());
create policy "community_comments_location_read" on public.community_comments for select to authenticated
using(exists(select 1 from public.community_posts p where p.id=post_id and public.has_location_role(p.location_id,array['member','trainer','management','owner'])));
create policy "community_comments_member_insert" on public.community_comments for insert to authenticated
with check(author_id=auth.uid() and exists(select 1 from public.community_posts p where p.id=post_id and public.has_location_role(p.location_id,array['member'])));
create policy "push_subscriptions_self_manage" on public.member_push_subscriptions for all to authenticated
using(member_id=auth.uid()) with check(member_id=auth.uid());

create or replace function public.record_workout_activity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.member_activity_events(member_id,activity_type,source_id,points)
 values(new.member_id,'workout_completed',new.id,10) on conflict do nothing;
 return new;
end; $$;
drop trigger if exists member_workout_activity_record on public.member_workout_sessions;
create trigger member_workout_activity_record after insert on public.member_workout_sessions
for each row execute function public.record_workout_activity();

create or replace function public.record_food_activity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.member_activity_events(member_id,activity_type,source_id,points)
 values(new.member_id,'food_logged',new.id,1) on conflict do nothing;
 return new;
end; $$;
drop trigger if exists member_food_activity_record on public.member_food_logs;
create trigger member_food_activity_record after insert on public.member_food_logs
for each row execute function public.record_food_activity();

revoke all on function public.record_workout_activity() from public;
revoke all on function public.record_food_activity() from public;
