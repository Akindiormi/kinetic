-- Track the archival hand-off from temporary Kling output to durable Cloudflare Stream hosting.
alter table public.fitness_video_generation_requests
  drop constraint if exists fitness_video_generation_requests_status_check;

alter table public.fitness_video_generation_requests
  add constraint fitness_video_generation_requests_status_check
  check (status in ('queued','processing','archiving','review_required','failed','cancelled'));

alter table public.fitness_video_generation_requests
  add column if not exists archive_started_at timestamptz;
