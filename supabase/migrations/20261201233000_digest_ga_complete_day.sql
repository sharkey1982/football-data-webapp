-- ============================================================================
-- Chris, 1 Dec 2026: "The email with user stats seems inaccurate. It says no
-- real users. Google analytics shows some reasonable usage".
--
-- Cause: the digest took the newest day in ga.daily_totals, but that day was
-- usually still in progress when it was copied (30 Nov was copied at 20:23
-- that evening: 1 session, 0 engaged). The headline then said 0 real
-- visitors. The figures are the same property Chris looks at (his GA app,
-- 1 Dec: 6 active users, 5 new).
--
-- Fix:
--  1. Report the newest day that had finished when it was copied
--     (date < fetched_at's date), labelled with its date.
--  2. Lead with visitors (GA's "Active users", what Chris sees in GA), with
--     sessions and engaged sessions after it. The headline counts visitors.
-- The copy itself now starts from the on-time daily-import run (06:00 UTC),
-- see .github/workflows/daily-import.yml job ga.
-- Safe to re-run.
-- ============================================================================

create or replace function private.digest_real_visitors(p_digest jsonb, p_day date)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  d date; e bigint; s bigint; u bigint; e7 bigint; s7 bigint; u7 bigint;
  ai bigint; xx bigint; gs bigint; dir bigint; ai7 bigint;
  v_lines jsonb; v_head text; v_new jsonb;
begin
  -- The newest day that was complete when copied (a day copied on itself is
  -- still in progress).
  select max(date) into d from ga.daily_totals
   where date <= p_day and date < (fetched_at at time zone 'Europe/London')::date;
  if d is null then return p_digest; end if;

  select coalesce(sum(engaged_sessions), 0), coalesce(sum(sessions), 0), coalesce(sum(active_users), 0) into e, s, u
    from ga.daily_totals where date = d;
  select coalesce(sum(engaged_sessions), 0), coalesce(sum(sessions), 0), coalesce(sum(active_users), 0) into e7, s7, u7
    from ga.daily_totals where date > d - 7 and date <= d;
  select coalesce(sum(sessions) filter (where channel_group = 'AI Assistant' or source ~* '(chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|deepseek|meta\.ai)'), 0),
         coalesce(sum(sessions) filter (where source ~* '^(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)$'), 0),
         coalesce(sum(sessions) filter (where source = 'google' and medium = 'organic'), 0),
         coalesce(sum(sessions) filter (where channel_group = 'Direct'), 0)
    into ai, xx, gs, dir from ga.daily_by_channel where date = d;
  select coalesce(sum(sessions) filter (where channel_group = 'AI Assistant' or source ~* '(chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|deepseek|meta\.ai)'), 0)
    into ai7 from ga.daily_by_channel where date > d - 7 and date <= d;

  v_new := jsonb_build_array(
    format('Visitors, %s%s: %s (%s, %s engaged). Last 7 days: %s, %s (%s engaged).',
      to_char(d, 'Dy FMDD Mon'), case when d < p_day then ' (latest complete Google Analytics day)' else '' end,
      private.digest_n(u, 'visitor'), private.digest_n(s, 'session'), private.digest_int(e),
      private.digest_n(u7, 'visitor'), private.digest_n(s7, 'session'), private.digest_int(e7)),
    format('Where they came from that day: AI assistants %s, X %s, Google search %s, direct %s. AI assistants over 7 days: %s.',
      private.digest_int(ai), private.digest_int(xx), private.digest_int(gs), private.digest_int(dir), private.digest_n(ai7, 'session')),
    'Google Analytics counts only people who accept cookies; visitors are its "Active users" (7-day figure adds up the days, so a returning visitor counts once a day); engaged means 10+ seconds or 2+ pages. Cloudflare below counts all traffic, including crawlers.');

  select jsonb_agg(case when x.e->>'key' = 'traffic' then
           jsonb_set(x.e, '{lines}', v_new || coalesce((
             select jsonb_agg(to_jsonb(replace(l.v, '(Cloudflare, every visitor)', '(Cloudflare: all traffic, including bots)')) order by l.o)
               from jsonb_array_elements_text(x.e->'lines') with ordinality l(v, o)
              where l.v not like 'Google Analytics, latest complete day%'), '[]'::jsonb))
         else x.e end order by x.o)
    into v_lines
    from jsonb_array_elements(p_digest->'sections') with ordinality x(e, o);
  if v_lines is null then return p_digest; end if;

  v_head := regexp_replace(coalesce(p_digest->>'headline', ''), '([0-9,]+ visits?)\M',
              format('%s on %s (\1 incl. bots)', private.digest_n(u, 'GA visitor'), to_char(d, 'FMDD Mon')));
  return jsonb_set(jsonb_set(p_digest, '{sections}', v_lines), '{headline}', to_jsonb(v_head));
end;
$function$;
