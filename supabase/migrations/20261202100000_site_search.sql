-- ============================================================================
-- Site search (Chris, 2 Dec 2026: "a search box at the top of the menu to
-- search site content"). Design: claude/menu-search-ask-design-2026-12-02.md.
--
-- public.site_search(q): clubs, FPL players (this season), NFL teams and
-- players, tennis players, best matches first, at most p_limit (8). Pages are
-- searched in the browser from the site's own page list (journey.ts and
-- routeMeta.ts), so they need no database.
-- Match quality: exact name 0, name starts with it 1, a word starts with it 2,
-- contains it 3; then Premier League clubs and better-known players first
-- (FPL 30+ points, active NFL players, tennis top 100 still playing).
-- Accents and case are ignored. Safe to re-run.
-- ============================================================================
create or replace function public.site_search(q text, p_limit int default 8)
returns jsonb language sql stable security definer set search_path = '' as $$
  with p as (
    select lower(public.unaccent(trim(coalesce(q, '')))) as t,
           least(greatest(coalesce(p_limit, 8), 1), 20) as lim
  ),
  pl_teams as (
    select distinct canonical_team_id as team_id from public.fpl_players
     where season_id = public.fpl_current_season_id() and canonical_team_id is not null
  ),
  hits as (
    -- clubs
    select 'club' as kind, coalesce(t.display_name, t.canonical_name) as label,
           case when pt.team_id is not null then 'Premier League club' else 'Club' end as sub,
           '/football/teams/' || t.slug as path,
           lower(public.unaccent(coalesce(t.display_name, t.canonical_name))) as n,
           case when pt.team_id is not null then 0 else 1 end as boost
      from public.teams t left join pl_teams pt on pt.team_id = t.team_id
     where t.slug is not null
    union all
    -- FPL players this season
    select 'fpl_player', f.web_name,
           'FPL ' || (array['GK','DEF','MID','FWD'])[f.element_type] || ', £' || to_char(f.now_cost / 10.0, 'FM990.0') || 'm',
           '/fpl/players/' || f.slug,
           lower(public.unaccent(f.first_name || ' ' || f.second_name || ' ' || f.web_name)),
           case when f.total_points >= 30 then 0 else 1 end
      from public.fpl_players f
     where f.season_id = public.fpl_current_season_id() and f.slug is not null
    union all
    select 'nfl_team', n.name, 'NFL team', '/nfl/teams/' || n.slug, lower(public.unaccent(n.name || ' ' || coalesce(n.short_name, ''))), 0
      from public.nfl_teams n where n.slug is not null
    union all
    select 'nfl_player', n.name, 'NFL ' || coalesce(n.position, '') || coalesce(', ' || n.team_name, ''), '/nfl/players/' || n.slug,
           lower(public.unaccent(n.name)), case when n.status = 'ACT' then 1 else 3 end
      from public.nfl_players n where n.slug is not null
    union all
    select 'tennis_player', coalesce(tp.full_name, tp.name), 'Tennis, ' || tp.tour, '/tennis/players/' || lower(tp.tour) || '/' || tp.slug,
           lower(public.unaccent(coalesce(tp.full_name, '') || ' ' || tp.name)), case when tp.latest_rank <= 100 and tp.last_year >= extract(year from now()) - 1 then 1 else 3 end
      from public.tennis_players tp where tp.slug is not null
  ),
  scored as (
    select h.kind, h.label, h.sub, h.path, h.boost,
           case when h.n = p.t or lower(public.unaccent(h.label)) = p.t then 0
                when left(h.n, length(p.t)) = p.t then 1
                when strpos(' ' || h.n, ' ' || p.t) > 0 then 2
                else 3 end as score
      from hits h, p
     where length(p.t) >= 2
       -- inside a word only from 4 letters ("ars" shouldn't find the Bears)
       and (strpos(' ' || h.n, ' ' || p.t) > 0 or (length(p.t) >= 4 and strpos(h.n, p.t) > 0))
  ),
  best as (select distinct on (path) * from scored order by path, score, boost),
  top as (select * from best order by score + boost, score, length(label), label limit (select lim from p))
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'label', label, 'sub', sub, 'path', path)
                  order by score + boost, score, length(label), label), '[]'::jsonb)
    from top;
$$;
revoke all on function public.site_search(text, int) from public;
grant execute on function public.site_search(text, int) to anon, authenticated, service_role;
