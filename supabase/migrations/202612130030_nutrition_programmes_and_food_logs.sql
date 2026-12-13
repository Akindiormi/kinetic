-- Nutrition plans, trainer assignments and member food logs.
create table if not exists public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 140),
  description text,
  guidance text not null,
  daily_calorie_target integer check (daily_calorie_target is null or daily_calorie_target between 500 and 10000),
  protein_target_g integer check (protein_target_g is null or protein_target_g between 0 and 1000),
  carbs_target_g integer check (carbs_target_g is null or carbs_target_g between 0 and 1500),
  fat_target_g integer check (fat_target_g is null or fat_target_g between 0 and 500),
  meals jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_published or (reviewed_by is not null and reviewed_at is not null))
);

create table if not exists public.member_nutrition_assignments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  nutrition_plan_id uuid not null references public.nutrition_plans(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  starts_on date not null default current_date,
  status text not null default 'active' check (status in ('active','completed','paused')),
  coach_notes text,
  created_at timestamptz not null default now(),
  unique(member_id, nutrition_plan_id, starts_on)
);

create table if not exists public.member_food_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  food_name text not null check (char_length(trim(food_name)) between 2 and 160),
  serving_description text,
  calories integer not null check (calories between 0 and 10000),
  protein_g numeric(7,2) not null default 0 check (protein_g between 0 and 1000),
  carbs_g numeric(7,2) not null default 0 check (carbs_g between 0 and 1500),
  fat_g numeric(7,2) not null default 0 check (fat_g between 0 and 500),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists nutrition_assignments_member_status_idx on public.member_nutrition_assignments(member_id,status,starts_on desc);
create index if not exists food_logs_member_day_idx on public.member_food_logs(member_id,logged_on desc,created_at desc);
alter table public.nutrition_plans enable row level security;
alter table public.member_nutrition_assignments enable row level security;
alter table public.member_food_logs enable row level security;

create policy "nutrition_plans_read" on public.nutrition_plans for select to authenticated
using (is_published or public.has_location_role(location_id,array['owner','management','trainer']));
create policy "nutrition_plans_coach_insert" on public.nutrition_plans for insert to authenticated
with check (created_by=auth.uid() and not is_published and public.has_location_role(location_id,array['owner','management','trainer']));
create policy "nutrition_plans_coach_update" on public.nutrition_plans for update to authenticated
using (public.has_location_role(location_id,array['owner','management','trainer']))
with check (public.has_location_role(location_id,array['owner','management','trainer']) and (not is_published or (reviewed_by=auth.uid() and reviewed_at is not null)));

create policy "nutrition_assignments_member_trainer_read" on public.member_nutrition_assignments for select to authenticated
using (member_id=auth.uid() or assigned_by=auth.uid() or exists(select 1 from public.nutrition_plans np where np.id=nutrition_plan_id and public.has_location_role(np.location_id,array['owner','management','trainer'])));
create policy "nutrition_assignments_coach_insert" on public.member_nutrition_assignments for insert to authenticated
with check (assigned_by=auth.uid() and exists(
  select 1 from public.nutrition_plans np join public.role_assignments ra on ra.user_id=member_id
  where np.id=nutrition_plan_id and np.is_published
    and public.has_location_role(np.location_id,array['owner','management','trainer'])
    and ra.role='member' and (ra.location_id=np.location_id or ra.location_id is null)
));
create policy "nutrition_assignments_member_update" on public.member_nutrition_assignments for update to authenticated
using(member_id=auth.uid()) with check(member_id=auth.uid());

create policy "food_logs_self_read" on public.member_food_logs for select to authenticated using(member_id=auth.uid());
create policy "food_logs_self_insert" on public.member_food_logs for insert to authenticated with check(member_id=auth.uid());
create policy "food_logs_self_update" on public.member_food_logs for update to authenticated using(member_id=auth.uid()) with check(member_id=auth.uid());
create policy "food_logs_self_delete" on public.member_food_logs for delete to authenticated using(member_id=auth.uid());

create or replace function public.assign_nutrition_plan_to_member(p_nutrition_plan_id uuid,p_member_email text,p_coach_notes text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_location_id uuid; v_member_id uuid; v_assignment_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select location_id into v_location_id from public.nutrition_plans where id=p_nutrition_plan_id and is_published;
 if v_location_id is null then raise exception 'Published nutrition plan not found'; end if;
 if not public.has_location_role(v_location_id,array['owner','management','trainer']) then raise exception 'Not allowed to assign plans at this location'; end if;
 select u.id into v_member_id from auth.users u join public.role_assignments ra on ra.user_id=u.id
 where lower(u.email)=lower(trim(p_member_email)) and ra.role='member' and (ra.location_id=v_location_id or ra.location_id is null) limit 1;
 if v_member_id is null then raise exception 'Member account not found at this location'; end if;
 insert into public.member_nutrition_assignments(member_id,nutrition_plan_id,assigned_by,coach_notes)
 values(v_member_id,p_nutrition_plan_id,auth.uid(),left(p_coach_notes,1000))
 on conflict(member_id,nutrition_plan_id,starts_on) do update set status='active',assigned_by=auth.uid(),coach_notes=excluded.coach_notes
 returning id into v_assignment_id;
 return v_assignment_id;
end; $$;
revoke all on function public.assign_nutrition_plan_to_member(uuid,text,text) from public;
grant execute on function public.assign_nutrition_plan_to_member(uuid,text,text) to authenticated;
