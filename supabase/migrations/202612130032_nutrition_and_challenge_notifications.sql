-- Generate in-app alerts for coach-assigned nutrition plans and newly published gym challenges.
create or replace function public.notify_member_nutrition_assignment()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_title text; v_location_id uuid;
begin
 select title,location_id into v_title,v_location_id from public.nutrition_plans where id=new.nutrition_plan_id;
 insert into public.member_notifications(user_id,location_id,notification_type,title,body,href,metadata)
 values(new.member_id,v_location_id,'system','A nutrition programme was assigned to you',
 'Your coach assigned the programme "'||coalesce(v_title,'Nutrition plan')||'". Open Nutrition to review your meal guidance.',
 '/app/nutrition',jsonb_build_object('nutrition_assignment_id',new.id));
 return new;
end; $$;
drop trigger if exists nutrition_assignment_notification on public.member_nutrition_assignments;
create trigger nutrition_assignment_notification after insert on public.member_nutrition_assignments
for each row execute function public.notify_member_nutrition_assignment();

create or replace function public.notify_members_new_challenge()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.is_published then
  insert into public.member_notifications(user_id,location_id,notification_type,title,body,href,metadata)
  select ra.user_id,new.location_id,'system','A new gym challenge is live',
   'Join "'||new.title||'" and work towards the goal with your gym community.',
   '/app/community',jsonb_build_object('challenge_id',new.id)
  from public.role_assignments ra
  where ra.role='member' and (ra.location_id=new.location_id or ra.location_id is null);
 end if;
 return new;
end; $$;
drop trigger if exists new_challenge_notification on public.member_challenges;
create trigger new_challenge_notification after insert on public.member_challenges
for each row execute function public.notify_members_new_challenge();

revoke all on function public.notify_member_nutrition_assignment() from public, anon, authenticated;
revoke all on function public.notify_members_new_challenge() from public, anon, authenticated;
