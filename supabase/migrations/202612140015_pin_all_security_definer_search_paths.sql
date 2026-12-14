-- Pin every application-owned SECURITY DEFINER function to an empty search_path.
-- The migration chain adds RPCs and trigger functions after the initial hardening
-- migration, so apply the invariant to the complete final public-schema function set.
-- Function bodies must schema-qualify application objects; pg_catalog remains implicit.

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
      ''
    );
  END LOOP;
END;
$$;
