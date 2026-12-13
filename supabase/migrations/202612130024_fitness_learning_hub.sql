-- KINETIC Fitness Learning Hub: reviewed video tutorials, member progress, and AI production requests.
create table if not exists public.fitness_tutorials (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 140),
  category text not null default 'general' check (category in ('beginner','strength','muscle_building','weight_loss','cardio','mobility','flexibility','nutrition','general')),
  description text not null check (length(trim(description)) between 10 and 2000),
  difficulty text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced','all_levels')),
  duration_seconds integer check (duration_seconds is null or duration_seconds between 15 and 7200),
  video_provider text not null default 'youtube' check (video_provider in ('youtube','vimeo','mux','cloudflare_stream')),
  provider_video_id text not null check (length(trim(provider_video_id)) between 3 and 200),
  thumbnail_url text,
  instructions text not null check (length(trim(instructions)) between 10 and 5000),
  common_mistakes text,
  safety_notes text not null check (length(trim(safety_notes)) between 5 and 2000),
  equipment_needed text[] not null default '{}',
  target_muscles text[] not null default '{}',
  source_url text,
  rights_confirmed boolean not null default false,
  is_ai_generated boolean not null default false,
  ai_prompt text,
  status text not null default 'draft' check (status in ('draft','in_review','published','archived')),
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (reviewed_by is not null and reviewed_at is not null and rights_confirmed))
);

create index if not exists fitness_tutorials_location_status_idx
  on public.fitness_tutorials(location_id, status, created_at desc);

alter table public.fitness_tutorials enable row level security;

create policy "fitness_tutorials_read_published_or_team"
on public.fitness_tutorials for select to authenticated
using (
  status = 'published'
  or public.has_location_role(location_id, array['owner','management','trainer'])
);

create policy "fitness_tutorials_team_create_drafts"
on public.fitness_tutorials for insert to authenticated
with check (
  public.has_location_role(location_id, array['owner','management','trainer'])
  and created_by = auth.uid()
  and status in ('draft','in_review')
  and reviewed_by is null
  and reviewed_at is null
);

create policy "fitness_tutorials_team_update"
on public.fitness_tutorials for update to authenticated
using (public.has_location_role(location_id, array['owner','management','trainer']))
with check (
  public.has_location_role(location_id, array['owner','management','trainer'])
  and (
    status <> 'published'
    or (
      public.has_location_role(location_id, array['owner','management'])
      and reviewed_by = auth.uid()
      and reviewed_at is not null
      and rights_confirmed
    )
  )
);

create table if not exists public.fitness_tutorial_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tutorial_id uuid not null references public.fitness_tutorials(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, tutorial_id)
);

alter table public.fitness_tutorial_favorites enable row level security;
create policy "tutorial_favorites_self_manage"
on public.fitness_tutorial_favorites for all to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists(select 1 from public.fitness_tutorials t where t.id = tutorial_id and t.status = 'published')
);

create table if not exists public.fitness_tutorial_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tutorial_id uuid not null references public.fitness_tutorials(id) on delete cascade,
  last_position_seconds integer not null default 0 check (last_position_seconds between 0 and 7200),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(user_id, tutorial_id)
);

alter table public.fitness_tutorial_progress enable row level security;
create policy "tutorial_progress_self_manage"
on public.fitness_tutorial_progress for all to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists(select 1 from public.fitness_tutorials t where t.id = tutorial_id and t.status = 'published')
);

-- Provider-neutral queue. A worker can later submit these briefs to the configured AI video API.
-- Provider credentials must remain in server-side secrets, never in these rows or client code.
create table if not exists public.fitness_video_generation_requests (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  tutorial_id uuid references public.fitness_tutorials(id) on delete set null,
  title text not null check (length(trim(title)) between 3 and 140),
  exercise_or_topic text not null check (length(trim(exercise_or_topic)) between 3 and 160),
  visual_style text not null default 'realistic_coach' check (visual_style in ('realistic_coach','anatomy_explainer','motion_graphics')),
  target_duration_seconds integer not null default 60 check (target_duration_seconds between 15 and 180),
  creative_brief text not null check (length(trim(creative_brief)) between 20 and 4000),
  status text not null default 'queued' check (status in ('queued','processing','review_required','failed','cancelled')),
  provider text,
  provider_job_id text,
  output_video_provider text check (output_video_provider is null or output_video_provider in ('youtube','vimeo','mux','cloudflare_stream')),
  output_video_id text,
  error_message text,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fitness_video_generation_location_status_idx
  on public.fitness_video_generation_requests(location_id, status, created_at desc);

alter table public.fitness_video_generation_requests enable row level security;
create policy "video_generation_team_read"
on public.fitness_video_generation_requests for select to authenticated
using (
  requested_by = auth.uid()
  or public.has_location_role(location_id, array['owner','management','trainer'])
);

create policy "video_generation_team_request"
on public.fitness_video_generation_requests for insert to authenticated
with check (
  public.has_location_role(location_id, array['owner','management','trainer'])
  and requested_by = auth.uid()
  and status = 'queued'
  and provider is null
  and provider_job_id is null
  and output_video_id is null
);

create policy "video_generation_management_update"
on public.fitness_video_generation_requests for update to authenticated
using (public.has_location_role(location_id, array['owner','management']))
with check (public.has_location_role(location_id, array['owner','management']));
