-- Members have no post-edit workflow in the application. Removing direct UPDATE
-- prevents an author from moving a post into another gym by changing location_id.
DROP POLICY IF EXISTS community_posts_author_update ON public.community_posts;

REVOKE UPDATE ON TABLE public.community_posts
  FROM PUBLIC, anon, authenticated;
