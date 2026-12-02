-- ============================================================================
-- Chris, 2 Dec 2026: "we need to keep track of the questions being asked and
-- ensure we evolve the chat to be able to answer and the questions should be
-- included in the site admin (as should the emails registered (masked)) ...
-- If people are answering the same questions- are we able to ensure that the
-- site isn't using too much credit to keep answering?"
--
-- 1. Answer cache. public.ai_runs gets question_key (the question lower-cased
--    with punctuation dropped; an FPL team ID stays part of it), response
--    (what the visitor was shown) and cached_from (the run a repeat was served
--    from). ai-lab-run serves a repeat of a good answer from the last
--    ask_cache_hours (default 3) on the same prompt and tools without calling
--    the model: no cost, and it doesn't use up the visitor's 5 a day.
-- 2. Addresses masked for admins too: private.mask_email('chris@x.com') =
--    'c***@x.com'. get_email_subscribers_admin returns masked addresses.
-- 3. public.admin_home(): one call for the admin home page (/admin): Ask use
--    and spend, answers served from the cache and the money they saved, the
--    questions Ask couldn't fully answer (the to-do list for new tools),
--    the most repeated questions, newsletter sign-ups and site accounts
--    (masked). is_admin() only.
-- 4. admin_ask_questions rows say whether an answer came from the cache.
-- Safe to re-run.
-- ============================================================================

alter table public.ai_runs add column if not exists question_key text;
alter table public.ai_runs add column if not exists response jsonb;
alter table public.ai_runs add column if not exists cached_from bigint;
create index if not exists ai_runs_public_key_idx on public.ai_runs (question_key, created_at desc) where channel = 'public';

insert into public.ai_lab_settings (key, value)
values ('ask_cache_hours', '3'::jsonb)
on conflict (key) do nothing;

-- The same normalisation as askKey() in ai-lab-run, for older rows.
create or replace function private.ask_question_key(p text)
returns text language sql immutable set search_path = '' as $$
  select nullif(trim(regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]£]+', ' ', 'g')), '');
$$;
update public.ai_runs set question_key = private.ask_question_key(question)
 where channel = 'public' and question_key is null;

create or replace function private.mask_email(p text)
returns text language sql immutable set search_path = '' as $$
  select case when p is null or position('@' in p) < 2 then '***'
              else left(p, 1) || '***@' || split_part(p, '@', 2) end;
$$;
revoke all on function private.mask_email(text) from public, anon, authenticated;

create or replace function public.get_email_subscribers_admin()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_season bigint := public.fpl_current_season_id();
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'subscriber_id', s.subscriber_id,
             'email', private.mask_email(s.email),
             'status', s.status,
             'weekly', true,
             'late_news', 'alerts' = any (s.topics),
             'football', 'football_market' = any (s.topics),
             'fpl_entry_id', s.fpl_entry_id,
             'club', t.canonical_name,
             'watchlist', (select coalesce(jsonb_agg(p.web_name order by p.web_name), '[]'::jsonb)
                             from public.fpl_players p
                            where p.season_id = v_season and p.fpl_player_id = any (s.watchlist)),
             'late_news_sent', (select count(*) from private.email_alert_log a where a.subscriber_id = s.subscriber_id),
             'created_at', s.created_at,
             'confirmed_at', s.confirmed_at,
             'unsubscribed_at', s.unsubscribed_at)
           order by s.created_at desc)
      from private.email_subscribers s
      left join public.teams t on t.team_id = s.club_team_id), '[]'::jsonb);
end;
$$;
revoke all on function public.get_email_subscribers_admin() from public, anon;
grant execute on function public.get_email_subscribers_admin() to authenticated;

create or replace function public.admin_home()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  day_start timestamptz := (d::timestamp at time zone 'Europe/London');
  month_start timestamptz := (date_trunc('month', d)::timestamp at time zone 'Europe/London');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'ask', (select jsonb_build_object(
        'today', count(*) filter (where created_at >= day_start),
        'visitors_today', count(distinct client_hash) filter (where created_at >= day_start),
        'week', count(*) filter (where created_at >= now() - interval '7 days'),
        'total', count(*),
        'from_cache', count(*) filter (where cached_from is not null),
        'spend_today', round(coalesce(sum(cost_usd) filter (where created_at >= day_start), 0), 2),
        'spend_month', round(coalesce(sum(cost_usd) filter (where created_at >= month_start), 0), 2),
        'saved_by_cache', round(coalesce((select sum(o.cost_usd) from ai_runs c join ai_runs o on o.run_id = c.cached_from
                                           where c.channel = 'public' and c.created_at >= month_start), 0), 2),
        'cap_day', (select value from ai_lab_settings where key = 'ask_daily_usd'),
        'cap_month', (select value from ai_lab_settings where key = 'ask_monthly_usd'),
        'cache_hours', (select value from ai_lab_settings where key = 'ask_cache_hours'))
      from ai_runs where channel = 'public'),
    -- Not fully answered in the last 30 days: refused, partial, failed, or
    -- answered without any data tool. One line per distinct question.
    'needs_work', coalesce((select jsonb_agg(x order by x->>'last_at' desc) from (
        select jsonb_build_object(
          'question', (array_agg(regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', '') order by r.created_at desc))[1],
          'times', count(*),
          'last_at', max(r.created_at),
          'how', (array_agg(case when r.error is not null then 'error'
                                  when r.answer_type in ('refused', 'partial') then r.answer_type
                                  else 'no data' end order by r.created_at desc))[1],
          'run_id', max(r.run_id)) x
          from ai_runs r
         where r.channel = 'public' and r.cached_from is null and r.created_at >= now() - interval '30 days'
           and (r.error is not null or r.answer_type in ('refused', 'partial')
                or not exists (select 1 from ai_run_steps s where s.run_id = r.run_id
                                and s.error is null and s.tool_name not in ('submit_answer', 'find_entity', 'link_pages')))
         group by coalesce(r.question_key, r.question)
         limit 50) q), '[]'::jsonb),
    'repeated', coalesce((select jsonb_agg(x order by (x->>'times')::int desc) from (
        select jsonb_build_object(
          'question', (array_agg(regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', '') order by r.created_at desc))[1],
          'times', count(*),
          'from_cache', count(*) filter (where r.cached_from is not null)) x
          from ai_runs r
         where r.channel = 'public' and r.created_at >= now() - interval '30 days' and r.question_key is not null
         group by r.question_key
        having count(*) > 1
         order by count(*) desc
         limit 10) q), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
        select jsonb_build_object(
          'run_id', r.run_id, 'at', r.created_at,
          'question', regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', ''),
          'how', case when r.error is not null then 'error' when r.cached_from is not null then 'from cache'
                      else coalesce(r.answer_type, 'answered') end,
          'cost_usd', r.cost_usd) x
          from ai_runs r where r.channel = 'public'
         order by r.created_at desc limit 10) q), '[]'::jsonb),
    'signups', (select jsonb_build_object(
        'confirmed', count(*) filter (where status = 'confirmed'),
        'pending', count(*) filter (where status = 'pending'),
        'rows', coalesce(jsonb_agg(jsonb_build_object(
                  'email', private.mask_email(email), 'status', status, 'at', created_at,
                  'fpl', fpl_entry_id is not null) order by created_at desc), '[]'::jsonb))
      from private.email_subscribers),
    'accounts', (select jsonb_build_object(
        'count', count(*),
        'rows', coalesce(jsonb_agg(jsonb_build_object(
                  'email', private.mask_email(email), 'admin', is_admin, 'at', created_at) order by created_at desc), '[]'::jsonb))
      from app_users));
end;
$$;
revoke all on function public.admin_home() from public, anon;
grant execute on function public.admin_home() to authenticated;

-- 4. admin_ask_questions: as 20261202190000, plus 'cached' per row and cache counts.
create or replace function public.admin_ask_questions(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  day_start timestamptz := (d::timestamp at time zone 'Europe/London');
  month_start timestamptz := (date_trunc('month', d)::timestamp at time zone 'Europe/London');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'summary', (select jsonb_build_object(
        'today', count(*) filter (where created_at >= day_start),
        'visitors_today', count(distinct client_hash) filter (where created_at >= day_start),
        'week', count(*) filter (where created_at >= now() - interval '7 days'),
        'month_to_date', count(*) filter (where created_at >= month_start),
        'total', count(*),
        'refused', count(*) filter (where answer_type = 'refused'),
        'errors', count(*) filter (where error is not null),
        'from_cache', count(*) filter (where cached_from is not null),
        'spend_today', round(coalesce(sum(cost_usd) filter (where created_at >= day_start), 0), 2),
        'spend_month', round(coalesce(sum(cost_usd) filter (where created_at >= month_start), 0), 2),
        'cap_day', (select value from ai_lab_settings where key = 'ask_daily_usd'),
        'cap_month', (select value from ai_lab_settings where key = 'ask_monthly_usd'),
        'per_visitor', (select value from ai_lab_settings where key = 'ask_per_visitor_day'),
        'enabled', (select value from ai_lab_settings where key = 'ask_public_enabled'))
      from ai_runs where channel = 'public'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'run_id', r.run_id, 'at', r.created_at,
        'question', regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', ''),
        'fpl_id', (regexp_match(r.question, '^My FPL team ID is (\d+)\.'))[1],
        'answer', r.answer, 'answer_type', r.answer_type, 'error', r.error,
        'cost_usd', r.cost_usd, 'seconds', round(r.latency_ms / 1000.0, 1), 'rounds', r.rounds,
        'prompt', r.prompt_id,
        'visitor', left(r.client_hash, 6),
        'cached', r.cached_from is not null,
        'tools', (select jsonb_agg(distinct s.tool_name) from ai_run_steps s
                   where s.run_id = r.run_id and s.tool_name not in ('submit_answer', 'find_entity', 'link_pages')))
        order by r.created_at desc)
      from ai_runs r
     where r.channel = 'public' and r.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_ask_questions(int) from public, anon;
grant execute on function public.admin_ask_questions(int) to authenticated;
