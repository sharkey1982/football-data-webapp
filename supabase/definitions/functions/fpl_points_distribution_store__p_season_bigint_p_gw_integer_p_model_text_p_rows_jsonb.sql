-- Live definition exported from the database (function fpl_points_distribution_store(p_season bigint, p_gw integer, p_model text, p_rows jsonb)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.fpl_points_distribution_store(p_season bigint, p_gw integer, p_model text, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int;
begin
  delete from public.fpl_points_distribution where season_id = p_season and fpl_event_id = p_gw;
  insert into public.fpl_points_distribution (season_id, fpl_event_id, fpl_player_id, model_version, generated_at, xpts, mean,
         p10, p25, p50, p75, p90, p_blank, p_return, p_haul, q)
  select p_season, p_gw, (r->>'fpl_player_id')::int, p_model, now(), (r->>'xpts')::numeric, (r->>'mean')::numeric,
         (r->>'p10')::numeric, (r->>'p25')::numeric, (r->>'p50')::numeric, (r->>'p75')::numeric, (r->>'p90')::numeric,
         (r->>'p_blank')::numeric, (r->>'p_return')::numeric, (r->>'p_haul')::numeric,
         array(select x::numeric from jsonb_array_elements_text(r->'q') x)
    from jsonb_array_elements(p_rows) r;
  get diagnostics n = row_count;
  return n;
end;
$function$
;
