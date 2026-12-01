-- ============================================================================
-- Ask FixtureShark about your own FPL team (toolset ai_tools_v3, prompt
-- analyst_v3). Chris, 1 Dec 2026: "an ask the shark ai section ... where
-- users can ask questions about their fpl teams based on our data". Step 1
-- of the plan in the project doc ask-the-shark-your-team-2026-12-01.
--
--   ai_tool_get_fpl_team(args)        {entry_id, gameweeks?}
--   ai_tool_fpl_transfer_options(args) {entry_id, player_out, gameweeks?, limit?}
--
-- Both read the squad through public.fpl_entry_fetch (the Squad Check fetch:
-- FPL's public API, 5-minute cache, rate limited). The squad is the one at
-- the last deadline; a Free Hit team is swapped for the team it reverts to.
-- Selling price: FPL's rule (half the rise, rounded down) from the latest
-- transfer-in price, else the season-start price. Free transfers are not in
-- FPL's public data. Projections: fpl_projection_frontend_feed_v6, the same
-- numbers the site shows. Called only by ai-lab-run (service role).
-- ============================================================================

-- The squad with prices, projections and status. Shared by both tools.
create or replace function private.ai_fpl_squad(p_entry_id bigint, p_gws int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb; v_season bigint := public.fpl_current_season_id(); v_gw int; n int := least(greatest(coalesce(p_gws, 1), 1), 6);
  pk jsonb; bank numeric; rows jsonb;
begin
  r := public.fpl_entry_fetch(p_entry_id);
  if r->>'status' <> 'ok' then
    return jsonb_build_object('error', case r->>'status'
      when 'not_found' then 'No FPL team with that ID.'
      when 'bad_id' then 'That is not a valid FPL team ID (a number up to 8 digits).'
      when 'busy' then 'Too many FPL lookups just now; try again in a minute.'
      when 'not_started' then 'That team has not played a gameweek yet.'
      else 'FPL did not answer; try again shortly.' end);
  end if;
  pk := case when r->'picks'->>'active_chip' = 'freehit' and r->'prev_picks' is not null then r->'prev_picks' else r->'picks' end;
  bank := coalesce((r->'picks'->>'bank')::numeric, 0) / 10;
  select min(fpl_event_id) into v_gw from fpl_gameweeks where season_id = v_season and deadline_time > now();

  with picks as (
    select (p->>'element')::int id, (p->>'position')::int slot, coalesce((p->>'is_captain')::boolean, false) cap,
           coalesce((p->>'is_vice_captain')::boolean, false) vice
      from jsonb_array_elements(pk->'picks') p
  ),
  bought as (
    select distinct on ((t->>'element_in')::int) (t->>'element_in')::int id, (t->>'element_in_cost')::int cost
      from jsonb_array_elements(coalesce(r->'transfers', '[]'::jsonb)) t
     order by (t->>'element_in')::int, (t->>'event')::int desc, t->>'time' desc
  ),
  proj as (
    select v.fpl_player_id id,
           sum(v.expected_fpl_points) filter (where f.matchweek = v_gw) xp1,
           sum(v.expected_fpl_points) xpn, avg(v.start_probability) filter (where f.matchweek = v_gw) start1,
           sum(v.expected_minutes) filter (where f.matchweek = v_gw) mins1
      from fpl_projection_frontend_feed_v6 v join fixtures f on f.fixture_id = v.fixture_id
     where f.league_id = 1 and f.season_id = v_season and f.matchweek between v_gw and v_gw + n - 1
       and v.fpl_player_id in (select id from picks)
     group by v.fpl_player_id
  ),
  sq as (
    select pl.fpl_player_id id, pl.web_name player, tm.display_name team, pl.fpl_team_id, public.ai_fpl_position(pl.element_type) position,
           pl.element_type, pk2.slot, pk2.slot <= 11 starting, case when pk2.slot > 11 then pk2.slot - 11 end bench_order,
           pk2.cap captain, pk2.vice vice_captain,
           round(pl.now_cost / 10.0, 1) price,
           coalesce(b.cost, pl.now_cost - coalesce((pl.source_payload->>'cost_change_start')::int, 0)) bought_tenths,
           pl.now_cost, pl.status fpl_status, pl.chance_of_playing_next_round, nullif(pl.news, '') news,
           round(coalesce(pr.xp1, 0), 2) projected_next_gw, round(coalesce(pr.xpn, 0), 2) projected_over_gws,
           round(pr.start1, 2) start_probability_next_gw, round(coalesce(pr.mins1, 0)) expected_minutes_next_gw,
           private.social_next_fixtures(v_season, pl.fpl_team_id, v_gw, n) next_fixtures
      from picks pk2
      join fpl_players pl on pl.season_id = v_season and pl.fpl_player_id = pk2.id
      left join teams tm on tm.team_id = pl.canonical_team_id
      left join bought b on b.id = pk2.id
      left join proj pr on pr.id = pk2.id
  )
  select jsonb_agg(jsonb_build_object(
           'fpl_player_id', id, 'player', player, 'team', team, 'fpl_team_id', fpl_team_id, 'position', position, 'element_type', element_type,
           'slot', slot, 'starting', starting, 'bench_order', bench_order, 'captain', captain, 'vice_captain', vice_captain,
           'price', price,
           'selling_price', round((case when now_cost > bought_tenths then bought_tenths + (now_cost - bought_tenths) / 2 else now_cost end) / 10.0, 1),
           'fpl_status', fpl_status, 'chance_of_playing_next_round', chance_of_playing_next_round, 'news', news,
           'projected_next_gw', projected_next_gw, 'projected_over_gws', projected_over_gws,
           'start_probability_next_gw', start_probability_next_gw, 'expected_minutes_next_gw', expected_minutes_next_gw,
           'next_fixtures', next_fixtures) order by slot)
    into rows from sq;

  return jsonb_build_object(
    'entry', r->'entry', 'squad_gameweek', (r->'entry'->>'current_event')::int, 'next_gameweek', v_gw,
    'gameweeks', case when n = 1 then v_gw::text else v_gw || '-' || (v_gw + n - 1) end, 'n_gameweeks', n,
    'active_chip_last_deadline', r->'picks'->'active_chip', 'chips_used', r->'chips',
    'bank', bank, 'transfers_known', r->'transfers_known', 'rows', coalesce(rows, '[]'::jsonb));
end;
$$;
revoke all on function private.ai_fpl_squad(bigint, int) from public, anon, authenticated;

-- ---------------------------------------------------------------- get_fpl_team
create or replace function public.ai_tool_get_fpl_team(args jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare s jsonb; rows jsonb; lead jsonb; v_id bigint;
begin
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if v_id is null then return jsonb_build_object('error', 'Pass entry_id: the FPL team ID (the number in the team''s web address).'); end if;
  s := private.ai_fpl_squad(v_id, (args->>'gameweeks')::int);
  if s ? 'error' then return s; end if;
  rows := s->'rows';
  with r as (select x from jsonb_array_elements(rows) x)
  select jsonb_build_object(
    'best_captain', (select jsonb_agg(x->>'player') from r where (x->>'starting')::boolean
                       and (x->>'projected_next_gw')::numeric = (select max((x->>'projected_next_gw')::numeric) from r where (x->>'starting')::boolean)),
    'current_captain', (select x->>'player' from r where (x->>'captain')::boolean),
    'lowest_projected_starters', (select jsonb_agg(p order by xp) from (
        select x->>'player' p, (x->>'projected_next_gw')::numeric xp from r
         where (x->>'starting')::boolean and (x->>'element_type')::int <> 1 order by 2 limit 2) z),
    'bench_projected_above_a_starter', (select jsonb_agg(x->>'player') from r
        where not (x->>'starting')::boolean and (x->>'element_type')::int <> 1
          and (x->>'projected_next_gw')::numeric > (select min((y->>'projected_next_gw')::numeric) from jsonb_array_elements(rows) y
                                                     where (y->>'starting')::boolean and (y->>'element_type')::int <> 1)),
    'flagged', (select jsonb_agg(jsonb_build_object('player', x->>'player', 'status', x->>'fpl_status', 'news', x->>'news'))
                  from r where x->>'fpl_status' <> 'a'),
    'squad_projected_next_gw_starting_xi', (select round(sum((x->>'projected_next_gw')::numeric), 1) from r where (x->>'starting')::boolean),
    'team_value', (select round(sum((x->>'price')::numeric), 1) from r))
  into lead;
  return jsonb_build_object('tool', 'get_fpl_team',
    'source', jsonb_build_array('FPL public API (entry, picks, transfers)', 'fpl_players', 'fpl_projection_frontend_feed_v6'), 'as_of', now(), 'kind', 'mixed',
    'entry', s->'entry', 'squad_gameweek', s->'squad_gameweek', 'next_gameweek', s->'next_gameweek', 'gameweeks', s->'gameweeks',
    'bank', s->'bank', 'active_chip_last_deadline', s->'active_chip_last_deadline', 'chips_used', s->'chips_used',
    'note', 'The squad is as it stood at the GW' || (s->>'squad_gameweek') || ' deadline; transfers made since then are not visible. '
         || 'price is the current FPL price; selling_price follows FPL''s rule from the price paid (estimated from the season-start price when the transfer history is not available). '
         || 'Free transfers are not in FPL''s public data. projected_* and start/minutes figures are FixtureShark model estimates (projected_over_gws sums gameweeks '
         || (s->>'gameweeks') || '); status, news and prices are FPL data. Use the leaders object for any best/lowest claim.',
    'leaders', lead, 'rows', rows);
end;
$$;

-- ---------------------------------------------------------------- fpl_transfer_options
create or replace function public.ai_tool_fpl_transfer_options(args jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s jsonb; v_id bigint; v_season bigint := public.fpl_current_season_id(); outp jsonb; budget numeric; lim int; n int; v_gw int; res jsonb;
  want text := lower(trim(coalesce(args->>'player_out', '')));
begin
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if v_id is null then return jsonb_build_object('error', 'Pass entry_id: the FPL team ID.'); end if;
  if want = '' then return jsonb_build_object('error', 'Pass player_out: the player in the squad to sell.'); end if;
  n := least(greatest(coalesce((args->>'gameweeks')::int, 3), 1), 6);
  lim := least(greatest(coalesce((args->>'limit')::int, 5), 1), 10);
  s := private.ai_fpl_squad(v_id, n);
  if s ? 'error' then return s; end if;
  v_gw := (s->>'next_gameweek')::int;

  -- The player to sell must be in the squad (accents and case ignored).
  select x into outp from jsonb_array_elements(s->'rows') x
   where public.unaccent(lower(x->>'player')) = public.unaccent(want)
      or public.unaccent(lower(x->>'player')) like '%' || public.unaccent(want) || '%'
   order by (public.unaccent(lower(x->>'player')) = public.unaccent(want)) desc limit 1;
  if outp is null then
    return jsonb_build_object('error', format('%s is not in this squad. The squad is: %s.', args->>'player_out',
      (select string_agg(x->>'player', ', ') from jsonb_array_elements(s->'rows') x)));
  end if;
  budget := (outp->>'selling_price')::numeric + (s->>'bank')::numeric;

  with squad as (select (x->>'fpl_player_id')::int id, (x->>'fpl_team_id')::int club from jsonb_array_elements(s->'rows') x),
  clubs as (select club, count(*) c from squad where id <> (outp->>'fpl_player_id')::int group by club),
  cand as (
    select pl.fpl_player_id id, pl.web_name player, tm.display_name team, pl.fpl_team_id, round(pl.now_cost / 10.0, 1) price,
           pl.status fpl_status, pl.chance_of_playing_next_round, nullif(pl.news, '') news, pl.selected_by_percent
      from fpl_players pl left join teams tm on tm.team_id = pl.canonical_team_id
     where pl.season_id = v_season and pl.element_type = (outp->>'element_type')::int
       and pl.now_cost <= round(budget * 10) and pl.fpl_player_id not in (select id from squad)
       and coalesce((select c from clubs where clubs.club = pl.fpl_team_id), 0) < 3
       and pl.status not in ('u', 'n')
  ),
  proj as (
    select v.fpl_player_id id, sum(v.expected_fpl_points) xp, avg(v.start_probability) filter (where f.matchweek = v_gw) start1
      from fpl_projection_frontend_feed_v6 v join fixtures f on f.fixture_id = v.fixture_id
     where f.league_id = 1 and f.season_id = v_season and f.matchweek between v_gw and v_gw + n - 1
       and v.fpl_player_id in (select id from cand)
     group by v.fpl_player_id
  ),
  ranked as (
    select c.*, round(coalesce(p.xp, 0), 2) projected_over_gws, round(p.start1, 2) start_probability_next_gw,
           round(coalesce(p.xp, 0) - (outp->>'projected_over_gws')::numeric, 2) gain_over_player_out,
           private.social_next_fixtures(v_season, c.fpl_team_id, v_gw, n) next_fixtures
      from cand c left join proj p on p.id = c.id
     order by coalesce(p.xp, 0) desc, c.price limit lim
  )
  select jsonb_agg(to_jsonb(ranked) - 'id' - 'fpl_team_id' order by projected_over_gws desc, price) into res from ranked;

  return jsonb_build_object('tool', 'fpl_transfer_options',
    'source', jsonb_build_array('FPL public API (entry, picks, transfers)', 'fpl_players', 'fpl_projection_frontend_feed_v6'), 'as_of', now(), 'kind', 'mixed',
    'gameweeks', s->'gameweeks',
    'player_out', jsonb_build_object('player', outp->>'player', 'team', outp->>'team', 'position', outp->>'position',
      'selling_price', (outp->>'selling_price')::numeric, 'projected_over_gws', (outp->>'projected_over_gws')::numeric,
      'fpl_status', outp->>'fpl_status', 'news', outp->>'news'),
    'bank', (s->>'bank')::numeric, 'budget', budget,
    'leaders', jsonb_build_object(
      'best_replacement', res->0->>'player',
      'best_gain', (res->0->>'gain_over_player_out')::numeric,
      'any_improvement', coalesce((res->0->>'gain_over_player_out')::numeric, 0) > 0),
    'note', 'Same-position players the manager can afford (selling price of the player out plus the bank), not already in the squad, keeping at most 3 per club; ranked by FixtureShark projected points over gameweeks '
         || (s->>'gameweeks') || ' (model estimates). The squad is as at the last deadline. A transfer beyond the free ones costs 4 points; free transfers are not in FPL''s public data.',
    'rows', coalesce(res, '[]'::jsonb));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['ai_tool_get_fpl_team(jsonb)', 'ai_tool_fpl_transfer_options(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- prompt analyst_v3
insert into public.ai_prompt_versions (prompt_id, notes, body)
select 'analyst_v3',
  'analyst_v2 + your own FPL team (toolset ai_tools_v3: get_fpl_team, fpl_transfer_options). 1 Dec 2026.',
  body || $add$

Questions about the user's own FPL team:
- When the question gives an FPL team ID, call get_fpl_team with it first. Answer about that squad, naming its players.
- For "who should I captain", use get_fpl_team's leaders.best_captain and say who is captain now.
- For "who should I sell", "who should I buy" or "should I swap X for Y", use fpl_transfer_options for the player being sold (and compare_fpl_players for named swaps). Quote the budget, the projected gain and any flag; never work out budgets or rankings yourself.
- Say once, briefly, that the squad is as it stood at the last deadline, and that a transfer beyond the free ones costs 4 points (free transfers are not in FPL's public data; if it matters, ask how many the user has).
- If no FPL team ID is given and the question is about "my team", ask for the ID (the number in the team's web address on the FPL site) and answer with answer_type refused.$add$
  from public.ai_prompt_versions where prompt_id = 'analyst_v2'
on conflict (prompt_id) do nothing;
