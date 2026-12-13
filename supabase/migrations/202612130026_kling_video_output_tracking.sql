-- Keep generated source URLs available for staff to retrieve and transfer into durable video hosting.
alter table public.fitness_video_generation_requests
  add column if not exists generated_video_url text,
  add column if not exists generated_video_id text,
  add column if not exists generated_at timestamptz;

alter table public.fitness_video_generation_requests
  add constraint fitness_video_generation_url_https
  check (generated_video_url is null or generated_video_url like 'https://%');
