-- ============================================================================
-- Chris, 1 Dec 2026: "Has anyone entered / stored their fpl id too?" ...
-- (offered: a daily count of team lookups, without saving the IDs) "Ok yes".
--
-- Counts each day how many times a team was looked up, and how many
-- different teams, per tool:
--   team : public.fpl_entry_fetch from the site (FPL home, Rate My Team,
--          Squad Check)
--   ask  : the same function called by Ask FixtureShark (as service_role)
--   live : public.fpl_live_entry (FPL Live)
-- Only the counts are kept. Different teams are counted with a hash salted
-- by a random value for that day; the hashes and the salt are deleted once
-- the day is over, so nothing links a count back to a team. The admin's own
-- team (the admin's subscriber FPL ID) is not counted.
--
-- How: the two public functions are moved to private (renamed *_inner,
-- unchanged) and the public names become thin wrappers that call them and
-- note the lookup. Counting can never break a lookup (errors are swallowed).
-- NOTE for later migrations: change the *_inner functions, not the wrappers.
--
-- The daily digest's traffic section gets a line with the counts.
-- Safe to re-run.
-- ============================================================================

create table if not exists private.fpl_lookup_counts (
  day date not null,
  tool text not null,
  lookups int not null default 0,
  teams int not null default 0,
  primary key (day, tool)
);
create table if not exists private.fpl_lookup_salt (
  day date primary key,
  salt text not null
);
create table if not exists private.fpl_lookup_seen (
  day date not null,
  tool text not null,
  h text not null,
  primary key (day, tool, h)
);
revoke all on private.fpl_lookup_counts, private.fpl_lookup_salt, private.fpl_lookup_seen from public, anon, authenticated;

create or replace function private.fpl_lookup_note(p_tool text, p_entry_id bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  s text; n int;
begin
  if coalesce(p_status, '') <> 'ok' or p_entry_id is null then return; end if;
  -- The admin's own team is not counted.
  if exists (select 1 from private.email_subscribers es
              where es.fpl_entry_id = p_entry_id
                and (es.email = (select ss.notify_email from public.social_settings ss limit 1)
                     or es.email in (select u.email from public.app_users u where u.is_admin))) then
    return;
  end if;
  delete from private.fpl_lookup_seen where day < d;
  delete from private.fpl_lookup_salt where day < d;
  insert into private.fpl_lookup_salt (day, salt) values (d, encode(extensions.gen_random_bytes(16), 'hex'))
  on conflict (day) do nothing;
  select salt into s from private.fpl_lookup_salt where day = d;
  insert into private.fpl_lookup_seen (day, tool, h) values (d, p_tool, md5(s || ':' || p_entry_id))
  on conflict do nothing;
  get diagnostics n = row_count;
  insert into private.fpl_lookup_counts (day, tool, lookups, teams) values (d, p_tool, 1, n)
  on conflict (day, tool) do update set lookups = fpl_lookup_counts.lookups + 1, teams = fpl_lookup_counts.teams + n;
exception when others then
  return;  -- counting must never break a lookup
end;
$$;
revoke all on function private.fpl_lookup_note(text, bigint, text) from public, anon, authenticated;

-- Move the originals to private (once).
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'private' and p.proname = 'fpl_entry_fetch_inner') then
    alter function public.fpl_entry_fetch(bigint) rename to fpl_entry_fetch_inner;
    alter function public.fpl_entry_fetch_inner(bigint) set schema private;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'private' and p.proname = 'fpl_live_entry_inner') then
    alter function public.fpl_live_entry(bigint, integer) rename to fpl_live_entry_inner;
    alter function public.fpl_live_entry_inner(bigint, integer) set schema private;
  end if;
end $$;
revoke all on function private.fpl_entry_fetch_inner(bigint) from public, anon, authenticated;
revoke all on function private.fpl_live_entry_inner(bigint, integer) from public, anon, authenticated;

create or replace function public.fpl_entry_fetch(p_entry_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
$$;
revoke all on function public.fpl_entry_fetch(bigint) from public;
grant execute on function public.fpl_entry_fetch(bigint) to anon, authenticated, service_role;

create or replace function public.fpl_live_entry(p_entry_id bigint, p_event_id integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  r := private.fpl_live_entry_inner(p_entry_id, p_event_id);
  perform private.fpl_lookup_note('live', p_entry_id, r ->> 'status');
  return r;
end;
$$;
revoke all on function public.fpl_live_entry(bigint, integer) from public;
grant execute on function public.fpl_live_entry(bigint, integer) to anon, authenticated, service_role;

-- The digest line.
create or replace function private.digest_fpl_lookups(p_day date)
returns text language sql stable security definer set search_path = '' as $$
  with t as (
    select tool,
           coalesce(sum(lookups) filter (where day = p_day), 0) l1, coalesce(sum(teams) filter (where day = p_day), 0) t1,
           coalesce(sum(lookups), 0) l7, coalesce(sum(teams), 0) t7
      from private.fpl_lookup_counts where day > p_day - 7 and day <= p_day group by tool)
  select case when not exists (select 1 from private.fpl_lookup_counts where day <= p_day) then null else
    format('FPL team lookups, %s: %s. Last 7 days: %s. Your own team is not counted; "teams" adds up the days.',
      to_char(p_day, 'Dy FMDD Mon'),
      coalesce((select string_agg(format('%s %s (%s %s)', case tool when 'team' then 'site' when 'live' then 'FPL Live' else 'Ask' end,
                  l1, t1, case when t1 = 1 then 'team' else 'teams' end), ', ' order by tool desc) from t where l1 > 0), 'none'),
      coalesce((select string_agg(format('%s %s (%s %s)', case tool when 'team' then 'site' when 'live' then 'FPL Live' else 'Ask' end,
                  l7, t7, case when t7 = 1 then 'team' else 'teams' end), ', ' order by tool desc) from t where l7 > 0), 'none')) end;
$$;
revoke all on function private.digest_fpl_lookups(date) from public, anon, authenticated;

create or replace function private.digest_real_visitors(p_digest jsonb, p_day date)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  d date; e bigint; s bigint; u bigint; e7 bigint; s7 bigint; u7 bigint;
  ai bigint; xx bigint; gs bigint; dir bigint; ai7 bigint;
  v_lines jsonb; v_head text; v_new jsonb; v_fpl text;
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

  -- FPL team lookups on the digest day and the 7 days to it (20261202000000).
  v_fpl := private.digest_fpl_lookups(p_day);
  if v_fpl is not null then v_new := v_new || to_jsonb(v_fpl); end if;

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
