-- Live definition exported from the database (function fpl_live_entry(p_entry_id bigint, p_event_id integer)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.fpl_live_entry(p_entry_id bigint, p_event_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  r := private.fpl_live_entry_inner(p_entry_id, p_event_id);
  perform private.fpl_lookup_note('live', p_entry_id, r ->> 'status');
  return r;
end;
$function$
;
