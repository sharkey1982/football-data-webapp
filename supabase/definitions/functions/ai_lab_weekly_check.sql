-- Live definition exported from the database (function ai_lab_weekly_check()).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_lab_weekly_check()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  gw integer;
  nm text;
  prompt text := coalesce((select value #>> '{}' from public.ai_lab_settings where key = 'ask_public_prompt'), 'ask_public_v6');
  qs text[];
begin
  if coalesce((select (value #>> '{}')::boolean from public.ai_lab_settings where key = 'weekly_check_enabled'), false) is not true then
    return null;
  end if;
  -- the latest gameweek with its final reflection published in the last 4 days
  select r.fpl_event_id into gw
    from public.fpl_gameweek_reports r
   where r.kind = 'reflection' and r.status = 'published' and r.version >= 2
     and r.published_at >= now() - interval '4 days'
   order by r.published_at desc limit 1;
  if gw is null then return null; end if;
  nm := 'Weekly check GW' || gw || ' (' || prompt || ')';
  if exists (select 1 from public.ai_batches where name = nm) then return null; end if;
  select array_agg(question_id order by question_id) into qs
    from public.ai_benchmark_questions
   where is_active and answerable_now and volatility = 'live' and question_id like 'P%';
  if coalesce(array_length(qs, 1), 0) = 0 then return null; end if;
  return public.ai_lab_enqueue_batch(nm, 'claude-sonnet-5', prompt, qs);
end $function$
;
