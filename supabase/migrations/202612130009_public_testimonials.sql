create table if not exists public.public_testimonials (
 id uuid primary key default gen_random_uuid(),
 location_id uuid not null references public.locations(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 80),
 quote text not null check (char_length(quote) between 20 and 600),
 attribution text,
 is_published boolean not null default false,
 sort_order integer not null default 0,
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists public_testimonials_public_order_idx on public.public_testimonials(location_id,is_published,sort_order);
alter table public.public_testimonials enable row level security;
create policy "public_testimonials_published_read" on public.public_testimonials
 for select to anon,authenticated using (is_published=true);
create policy "public_testimonials_owner_read" on public.public_testimonials
 for select to authenticated using (public.has_location_role(location_id,array['owner','management']));
create policy "public_testimonials_owner_insert" on public.public_testimonials
 for insert to authenticated with check (public.has_location_role(location_id,array['owner']));
create policy "public_testimonials_owner_update" on public.public_testimonials
 for update to authenticated using (public.has_location_role(location_id,array['owner']))
 with check (public.has_location_role(location_id,array['owner']));
create policy "public_testimonials_owner_delete" on public.public_testimonials
 for delete to authenticated using (public.has_location_role(location_id,array['owner']));
