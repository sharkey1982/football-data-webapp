-- Live definition exported from the database (function fpl_entry_fetch(p_entry_id bigint)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.fpl_entry_fetch(p_entry_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  r := private.fpl_entry_fetch_inner(p_entry_id);
  perform private.fpl_lookup_note(
    -- Ask FixtureShark calls this as service_role (or with no request at all).
    case when nullif(current_setting('request.headers', true), '') is null
           or coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role', '') = 'service_role'
         then 'ask' else 'team' end,
    p_entry_id, r ->> 'status');
  return r;
end;
$function$
;
