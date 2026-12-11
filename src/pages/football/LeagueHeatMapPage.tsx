// ============================================================================
// src/pages/football/LeagueHeatMapPage.tsx
//
// Fixture heat map for a football league (Chris, 11 Dec 2026: "Can you
// easily enough make a fixture heat map for the championship"). The same
// numbers and colours as the FPL heat map (/fantasy): each team's next rounds
// coloured by the goals expected for or against it, market-rated where the
// fixture is priced, Dixon-Coles otherwise. No FPL difficulty or gameweeks:
// columns are the league's own rounds, so it works for any league whose
// upcoming fixtures have rounds and predictions.
// ============================================================================

import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useKeyedFetch } from '../../hooks/useKeyedFetch';
import { getLeagues, getMostRecentFixtureSeason } from '../../lib/referenceApi';
import { getFantasyFixtureDifficulty } from '../../lib/modelApi';
import { HEAT_MAP_LEAGUES, LEAGUE_HEAT_MAP_PATH } from '../../lib/leagueHeatMap';
import FantasyFixtureHeatmap, { type FantasyHeatmapCell, type FantasyHeatmapRow } from '../../components/FantasyFixtureHeatmap';

const SPANS = [5, 10, 20] as const;
type Focus = 'attack' | 'defence';
type Basis = 'model' | 'dc';

/** 1 (kindest) to 5 (toughest), on the FPL heat map's absolute scale: 2+ goals
 * for is the greenest attack, 1 or fewer the reddest; goals against the reverse. */
export function difficulty(focus: Focus, goals: number): number {
  const t = focus === 'attack' ? 2 - goals : goals - 1;
  return 1 + 4 * Math.max(0, Math.min(1, t));
}

async function load(code: string) {
  const leagues = await getLeagues();
  const league = leagues?.find((l) => l.code === code);
  if (!league) throw new Error(`League ${code} not found`);
  const season = await getMostRecentFixtureSeason(league.league_id);
  if (!season) return { season: null, data: null };
  return { season: season.label, data: await getFantasyFixtureDifficulty(league.league_id, season.season_id) };
}

export default function LeagueHeatMapPage() {
  const [params, setParams] = useSearchParams();
  const league = HEAT_MAP_LEAGUES.find((l) => l.slug === params.get('league')) ?? HEAT_MAP_LEAGUES[0];
  const focus: Focus = params.get('focus') === 'defence' ? 'defence' : 'attack';
  const basis: Basis = params.get('basis') === 'dc' ? 'dc' : 'model';
  const spanParam = Number(params.get('rounds'));
  const span = (SPANS as readonly number[]).includes(spanParam) ? spanParam : 10;

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
  };

  useDocumentHead({
    title: `${league.name} fixture heat map: kindest and toughest runs`,
    description: `Every ${league.name} team's next fixtures coloured by the goals expected for and against them, easiest run first.`,
    path: LEAGUE_HEAT_MAP_PATH,
  });

  const { data, failed, loading } = useKeyedFetch(league.code, () => load(league.code));

  const rounds = useMemo(() => {
    const seen = new Set<number>();
    for (const t of data?.data?.teams ?? []) for (const f of t.fixtures) if (f.matchweek != null) seen.add(f.matchweek);
    return [...seen].sort((a, b) => a - b).slice(0, span);
  }, [data, span]);

  const rows: FantasyHeatmapRow[] = useMemo(() => {
    const inWindow = new Set(rounds);
    return (data?.data?.teams ?? [])
      .map((team) => {
        const cells = new Map<number, FantasyHeatmapCell>();
        let sum = 0;
        for (const f of team.fixtures) {
          // A rearranged game can share a round with another; the first is shown.
          if (f.matchweek == null || !inWindow.has(f.matchweek) || cells.has(f.matchweek)) continue;
          const goals = focus === 'attack'
            ? (basis === 'dc' ? f.model_goals_for : f.expected_goals_for)
            : (basis === 'dc' ? f.model_goals_against : f.expected_goals_against);
          cells.set(f.matchweek, { matchweek: f.matchweek, opponent_name: f.opponent_name, is_home: f.is_home, value: goals, difficulty: difficulty(focus, goals) });
          sum += goals;
        }
        const avg = cells.size ? sum / cells.size : NaN;
        return { team_id: team.team_id, team_name: team.team_name, windowTotal: sum, rankValue: cells.size ? difficulty(focus, avg) : Infinity, cellsByMatchweek: cells };
      })
      .filter((r) => r.cellsByMatchweek.size > 0)
      .sort((a, b) => a.rankValue - b.rankValue || (focus === 'attack' ? b.windowTotal - a.windowTotal : a.windowTotal - b.windowTotal));
  }, [data, rounds, focus, basis]);

  const toggle = <T extends string>(key: string, current: T, options: readonly (readonly [T, string])[]) => (
    <div className="flex rounded-md overflow-hidden border border-chalk-300">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={current === v}
          onClick={() => set(key, v)}
          className={['px-3 py-1.5 text-sm font-medium transition-colors', current === v ? 'bg-pitch-800 text-chalk-100' : 'bg-white text-ink-700 hover:bg-chalk-100'].join(' ')}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <article className="space-y-5">
      <header>
        <p className="font-mono text-xs text-pitch-700 uppercase tracking-widest">
          <Link to="/football" className="hover:underline">Football</Link> &middot; <Link to="/football/predict" className="hover:underline">Predict</Link>
        </p>
        <h1 className="font-display uppercase tracking-wide text-3xl text-ink-900 mt-1">{league.name} Fixture Heat Map</h1>
        <p className="text-ink-700 mt-2 max-w-prose">
          Every team&rsquo;s next {rounds.length || span} rounds{data?.season ? ` (${data.season})` : ''}, coloured by the goals we expect
          {focus === 'attack' ? ' them to score' : ' them to concede'}. The kindest run is at the top.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-4 bg-white border border-chalk-300 rounded-lg p-3">
        <label className="text-xs font-medium text-ink-500">
          <span className="block mb-1">League</span>
          <select
            data-testid="heat-map-league"
            value={league.slug}
            onChange={(e) => set('league', e.target.value)}
            className="border border-chalk-300 rounded-md px-2 py-1.5 text-sm text-ink-900 bg-white"
          >
            {HEAT_MAP_LEAGUES.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
          </select>
        </label>
        <div>
          <div className="text-xs font-medium text-ink-500 mb-1">Show</div>
          {toggle('focus', focus, [['attack', 'Goals for'], ['defence', 'Goals against']] as const)}
        </div>
        <div>
          <div className="text-xs font-medium text-ink-500 mb-1">Goals from</div>
          {toggle('basis', basis, [['model', 'Market'], ['dc', 'Dixon-Coles']] as const)}
        </div>
        <div>
          <div className="text-xs font-medium text-ink-500 mb-1">Rounds</div>
          {toggle('rounds', String(span), SPANS.map((s) => [String(s), `Next ${s}`] as const))}
        </div>
      </div>

      {loading && <p className="text-ink-500 font-mono text-sm">Loading&hellip;</p>}
      {failed && <p className="text-loss-700 text-sm">The fixtures couldn&rsquo;t be loaded. Try again in a minute.</p>}
      {!loading && !failed && rows.length === 0 && <p className="text-ink-500 text-sm">No upcoming {league.name} fixtures with predictions yet.</p>}

      {rows.length > 0 && (
        <>
          <FantasyFixtureHeatmap rows={rows} matchweeks={rounds} metric={focus === 'attack' ? 'xgf' : 'xga'} columnPrefix="R" />
          <p className="text-xs text-ink-500" data-testid="heat-map-note">
            Each cell is the opponent, home (H) or away (A), and the goals expected. The small figure by each team is the total
            across the rounds shown.{' '}
            {focus === 'attack' ? 'Green is 2 or more goals expected, red 1 or fewer.' : 'Green is 1 or fewer goals expected against, red 2 or more.'}{' '}
            {basis === 'model'
              ? 'Goals come from betting prices where the match is priced, otherwise from our Dixon-Coles model.'
              : 'Goals come from our Dixon-Coles model, built from results.'}{' '}
            <Link to="/football/projections" className="text-pitch-800 underline underline-offset-2">Every predicted scoreline</Link>
          </p>
        </>
      )}
    </article>
  );
}
