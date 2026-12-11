import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getLeagues,
  getTeams,
  getMostRecentFixtureSeason,
  getTeamsInLeagueFixtures,
} from '../lib/api';
import { useDocumentHead } from '../hooks/useDocumentHead';

type TeamOption = { team_id: number; canonical_name: string; slug: string };
type LeagueOption = { league_id: number; code: string; name: string };

/** /teams: a club picker (11 Dec 2026 site tidy). It used to show its own
 * copy of a team's form; every club now opens its one team page,
 * /football/teams/:slug. */
export default function TeamExplorer() {

  const [leagues, setLeagues] = useState<LeagueOption[]>([]);
  // Defaults to the Premier League (E0). undefined = not decided yet: the
  // team list waits for the leagues to load, so it doesn't fetch every team
  // and then refetch the Premier League ones (a visible flash). E0 is found
  // by its code rather than a hard-coded id; if it is ever missing, the
  // page falls back to all divisions. "All divisions" stays one click away.
  const [leagueFilter, setLeagueFilter] = useState<number | null | undefined>(undefined);

  const [allTeams, setAllTeams] = useState<TeamOption[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [nameFilter, setNameFilter] = useState('');

  const [error, setError] = useState<string | null>(null);

  useDocumentHead({
    title: 'Teams: find any club',
    description: 'Find any club by division or name and open its page: results, form, fixtures and predictions.',
    path: '/football/teams',
  });

  useEffect(() => {
    getLeagues()
      .then((data) => {
        setLeagues(data ?? []);
        const e0 = (data ?? []).find((l) => l.code === 'E0');
        setLeagueFilter((cur) => (cur === undefined ? (e0?.league_id ?? null) : cur));
      })
      .catch(() => setLeagueFilter((cur) => (cur === undefined ? null : cur)));
  }, []);

  useEffect(() => {
    if (leagueFilter === undefined) return;
    setLoadingTeams(true);
    setError(null);
    (async () => {
      try {
        if (leagueFilter) {
          const season = await getMostRecentFixtureSeason(leagueFilter);
          if (season) {
            const teams = await getTeamsInLeagueFixtures(leagueFilter, season.season_id);
            setAllTeams(teams);
            return;
          }
        }
        const teams = await getTeams();
        setAllTeams((teams ?? []) as TeamOption[]);
      } catch (err: any) {
        setError(err.message ?? 'Failed to load teams');
      } finally {
        setLoadingTeams(false);
      }
    })();
  }, [leagueFilter]);

  // Resolves /football/teams/:slug on load -- the canonical, bookmarkable
  // entry point requested directly (previously this page had no URL state
  // for the selected team at all: not even a query string, just client
  // component state, so a specific team's view could never be linked to).
  const visibleTeams = allTeams.filter((t) =>
    t.canonical_name.toLowerCase().includes(nameFilter.trim().toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl uppercase tracking-wide">
          Teams
        </h1>
        <p className="text-ink-500 mt-1">
          Pick a club to open its page: results, form, the next match and its prediction.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 max-w-2xl">
        <div>
          <label htmlFor="team-division" className="block text-sm font-medium text-ink-700 mb-1">Filter by division</label>
          <select
            id="team-division"
            value={leagueFilter ?? ''}
            onChange={(e) => setLeagueFilter(e.target.value ? Number(e.target.value) : null)}
            className="w-full border border-chalk-300 rounded px-3 py-2 bg-white focus:border-pitch-700"
          >
            <option value="">All divisions</option>
            {leagues.map((l) => (
              <option key={l.league_id} value={l.league_id}>
                {l.code} &mdash; {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="team-name" className="block text-sm font-medium text-ink-700 mb-1">Filter by name</label>
          <input
            id="team-name"
            type="text"
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            placeholder="Start typing&hellip;"
            className="w-full border border-chalk-300 rounded px-3 py-2 bg-white focus:border-pitch-700"
          />
        </div>
      </div>

      {error && (
        <div className="border border-loss-600 bg-loss-600/10 text-loss-700 px-4 py-3 rounded">{error}</div>
      )}

      {loadingTeams && <p className="text-ink-500 font-mono text-sm">Loading teams&hellip;</p>}

      {!loadingTeams && visibleTeams.length > 0 && (
        <div className="border border-chalk-300 rounded-lg bg-white max-h-[28rem] overflow-y-auto">
          <ul className="divide-y divide-chalk-200">
            {visibleTeams.map((t) => (
              <li key={t.team_id}>
                <Link to={`/football/teams/${t.slug}`} className="block px-4 py-2 transition-colors hover:bg-chalk-100 text-ink-900">
                  {t.canonical_name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}


    </div>
  );
}
