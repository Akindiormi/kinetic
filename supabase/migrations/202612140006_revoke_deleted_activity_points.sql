-- Remove earned activity points when their source record is deleted.
-- This keeps self-service deletion and owner moderation from leaving orphaned rewards.

CREATE OR REPLACE FUNCTION public.remove_food_log_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.member_activity_events
  WHERE member_id = OLD.member_id
    AND activity_type = 'food_logged'
    AND source_id = OLD.id;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_community_post_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.member_activity_events
  WHERE member_id = OLD.author_id
    AND activity_type = 'community_post'
    AND source_id = OLD.id;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_challenge_join_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.member_activity_events
  WHERE member_id = OLD.member_id
    AND activity_type = 'challenge_joined'
    AND source_id = OLD.challenge_id;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_food_log_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.remove_community_post_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.remove_challenge_join_activity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS member_food_activity_revoke ON public.member_food_logs;
CREATE TRIGGER member_food_activity_revoke
AFTER DELETE ON public.member_food_logs
FOR EACH ROW EXECUTE FUNCTION public.remove_food_log_activity();

DROP TRIGGER IF EXISTS community_post_activity_revoke ON public.community_posts;
CREATE TRIGGER community_post_activity_revoke
AFTER DELETE ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.remove_community_post_activity();

DROP TRIGGER IF EXISTS challenge_join_activity_revoke ON public.member_challenge_entries;
CREATE TRIGGER challenge_join_activity_revoke
AFTER DELETE ON public.member_challenge_entries
FOR EACH ROW EXECUTE FUNCTION public.remove_challenge_join_activity();
