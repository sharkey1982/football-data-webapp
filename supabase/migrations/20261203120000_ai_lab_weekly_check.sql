-- AI Lab weekly check (Chris, 3 Dec 2026: "continue with recommendations" — the
-- AI Lab re-running itself after each gameweek).
--
-- Once the final reflection (version 2, after bonus points) for a gameweek is
-- published, queue the public Ask benchmark questions whose answers move with
-- the data (volatility 'live', ids P..) on the prompt public Ask uses now. The
-- existing queue (ai_lab_process_queue, every minute) runs them and the
-- automatic checks grade them, so /admin/ai-lab shows each week's pass rate
-- next to the last one: a drop means a tool, a data feed or the prompt broke.
--
-- About 29 questions x $0.05 = $1.60 a gameweek; the AI Lab's own monthly cap
-- (ai_lab_settings.monthly_cost_limit_usd) still applies. Switch off with
-- ai_lab_settings.weekly_check_enabled = false. Safe to re-run.

insert into public.ai_lab_settings (key, value, note)
values ('weekly_check_enabled', 'true'::jsonb,
        'Queue the live public Ask questions after each gameweek''s final reflection (ai_lab_weekly_check, daily 08:10 UTC). Chris, 3 Dec 2026.')
on conflict (key) do nothing;

create or replace function public.ai_lab_weekly_check()
returns bigint language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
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
end $$;
revoke all on function public.ai_lab_weekly_check() from public, anon, authenticated;
grant execute on function public.ai_lab_weekly_check() to service_role;

do $$ begin
  perform cron.unschedule('ai-lab-weekly-check');
exception when others then null; end $$;
select cron.schedule('ai-lab-weekly-check', '10 8 * * *', $$select public.ai_lab_weekly_check();$$);
