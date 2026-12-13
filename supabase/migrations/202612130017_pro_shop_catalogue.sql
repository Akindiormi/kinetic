-- Location-scoped product catalogue for the public Pro Shop.
-- This is catalogue groundwork only: no inventory, checkout, payment or fulfilment.
create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text check (description is null or char_length(description) <= 1200),
  category text check (category is null or char_length(category) <= 60),
  price_cents integer not null check (price_cents >= 0 and price_cents <= 10000000000),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_products_public_catalogue_idx
  on public.shop_products(location_id,is_published,created_at desc);
alter table public.shop_products enable row level security;

drop policy if exists "shop_products_public_or_staff_read" on public.shop_products;
create policy "shop_products_public_or_staff_read" on public.shop_products
for select using (
  (is_published = true and exists (
    select 1 from public.locations l where l.id = location_id and l.is_active = true
  ))
  or public.has_location_role(location_id,array['owner','management'])
);

drop policy if exists "shop_products_owner_management_insert" on public.shop_products;
create policy "shop_products_owner_management_insert" on public.shop_products
for insert to authenticated
with check (
  created_by = auth.uid()
  and public.has_location_role(location_id,array['owner','management'])
);

drop policy if exists "shop_products_owner_management_update" on public.shop_products;
create policy "shop_products_owner_management_update" on public.shop_products
for update to authenticated
using (public.has_location_role(location_id,array['owner','management']))
with check (public.has_location_role(location_id,array['owner','management']));

drop policy if exists "shop_products_owner_management_delete" on public.shop_products;
create policy "shop_products_owner_management_delete" on public.shop_products
for delete to authenticated
using (public.has_location_role(location_id,array['owner','management']));

grant select on public.shop_products to anon, authenticated;
grant insert, update, delete on public.shop_products to authenticated;
