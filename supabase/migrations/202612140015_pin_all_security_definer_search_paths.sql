-- Pin every application-owned SECURITY DEFINER function to a trusted search_path.
-- Some existing function bodies intentionally use unqualified public objects.
-- Keep public before pg_temp; API roles must not be able to CREATE in public.

DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT
      n.nspname,
      p.proname,
      pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_arguments
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    EXECUTE pg_catalog.format(
      'ALTER FUNCTION %I.%I(%s) SET search_path = %L',
      target.nspname,
      target.proname,
      target.identity_arguments,
      'public, pg_temp'
    );
  END LOOP;
END;
$$;
