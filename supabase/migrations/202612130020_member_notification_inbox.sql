-- In-app member notification inbox. External email/SMS delivery remains a separate integration.
create table if not exists public.member_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  notification_type text not null check (notification_type in ('waitlist_offer','booking_update','membership_update','system')),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 1000),
  href text not null default '/app',
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists member_notifications_user_unread_idx
  on public.member_notifications(user_id, created_at desc)
  where read_at is null;
create index if not exists member_notifications_user_created_idx
  on public.member_notifications(user_id, created_at desc);

alter table public.member_notifications enable row level security;
drop policy if exists "member_notifications_self_read" on public.member_notifications;
create policy "member_notifications_self_read" on public.member_notifications
for select to authenticated using (user_id = auth.uid());

revoke all on public.member_notifications from anon, authenticated;
grant select on public.member_notifications to authenticated;

create or replace function public.mark_member_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.member_notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = auth.uid();
end;
$$;

create or replace function public.mark_all_member_notifications_read()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_updated integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.member_notifications
  set read_at = now()
  where user_id = auth.uid() and read_at is null;
  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

create or replace function public.create_waitlist_offer_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_location_id uuid;
  v_class_title text;
  v_create boolean := false;
begin
  if tg_op = 'INSERT' then
    v_create := new.status = 'offered';
  elsif tg_op = 'UPDATE' then
    v_create := new.status = 'offered' and old.status is distinct from 'offered';
  end if;

  if v_create then
    select c.location_id, c.title
      into v_location_id, v_class_title
    from public.class_sessions s
    join public.classes c on c.id = s.class_id
    where s.id = new.session_id;

    insert into public.member_notifications(
      user_id, location_id, notification_type, title, body, href, metadata
    ) values (
      new.user_id,
      v_location_id,
      'waitlist_offer',
      'A class place is available',
      'A place opened in ' || coalesce(v_class_title, 'a class you joined') || '. Accept or decline your offer in My Bookings before the deadline.',
      '/app/bookings',
      jsonb_build_object(
        'session_id', new.session_id,
        'offer_expires_at', new.offer_expires_at
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists waitlist_offer_notification_insert on public.waitlist_entries;
create trigger waitlist_offer_notification_insert
after insert or update of status on public.waitlist_entries
for each row execute function public.create_waitlist_offer_notification();

-- Backfill notifications for any offer created after migration 019 but before this inbox existed.
insert into public.member_notifications(
  user_id, location_id, notification_type, title, body, href, metadata
)
select
  w.user_id,
  c.location_id,
  'waitlist_offer',
  'A class place is available',
  'A place opened in ' || c.title || '. Accept or decline your offer in My Bookings before the deadline.',
  '/app/bookings',
  jsonb_build_object('session_id', w.session_id, 'offer_expires_at', w.offer_expires_at)
from public.waitlist_entries w
join public.class_sessions s on s.id = w.session_id
join public.classes c on c.id = s.class_id
where w.status = 'offered'
  and w.offer_expires_at > now()
  and not exists (
    select 1 from public.member_notifications n
    where n.user_id = w.user_id
      and n.notification_type = 'waitlist_offer'
      and n.metadata ->> 'session_id' = w.session_id::text
  );

revoke all on function public.mark_member_notification_read(uuid) from public;
revoke all on function public.mark_all_member_notifications_read() from public;
revoke all on function public.create_waitlist_offer_notification() from public;
grant execute on function public.mark_member_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_member_notifications_read() to authenticated;
