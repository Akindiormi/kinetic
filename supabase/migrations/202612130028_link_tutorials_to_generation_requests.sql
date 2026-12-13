-- Link a published-or-draft tutorial to its AI production request so retries cannot create duplicates.
alter table public.fitness_tutorials
  add column if not exists generation_request_id uuid
  references public.fitness_video_generation_requests(id) on delete set null;

create unique index if not exists fitness_tutorials_generation_request_unique
  on public.fitness_tutorials(generation_request_id)
  where generation_request_id is not null;
