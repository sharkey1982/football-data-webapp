-- Live definition exported from the database (function fpl_captain_picks()).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.fpl_captain_picks()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object('kind', 'captain', 'gameweek', r->'gameweek', 'chosen_from', r->'chosen_from', 'options', r->'options')
    from (select public.ai_tool_captain_options('{"limit": 3}'::jsonb) r) x
   where not (r ? 'error');
$function$
;
