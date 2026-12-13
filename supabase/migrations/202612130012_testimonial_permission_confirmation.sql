-- Record the owner's confirmation that testimonial publication permission was obtained.
alter table public.public_testimonials
 add column if not exists publication_permission_confirmed boolean not null default false,
 add column if not exists permission_confirmed_by uuid references public.profiles(id) on delete set null,
 add column if not exists permission_confirmed_at timestamptz;
alter table public.public_testimonials
 drop constraint if exists public_testimonials_publish_requires_permission;
alter table public.public_testimonials
 add constraint public_testimonials_publish_requires_permission
 check (is_published=false or publication_permission_confirmed=true);
