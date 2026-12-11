import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TeamLink } from '../components/EntityLinks';
import { useTeamSlugs } from '../lib/teamSlugs';
import { seasonPathByCode } from '../lib/leagueSeasonApi';
import { getReportedUnconfirmed } from '../lib/fixturesApi';
import { useKeyedFetch } from '../hooks/useKeyedFetch';
import { formatMatchDate } from '../lib/formatDate';
import { getLeagues, getCountries, getLeagueIdsWithResults, getSeasons, getLeagueTable, getPointsRace, type LeagueTableRow, type RaceSeries } from '../lib/api';
import Timelapse from '../components/Timelapse';
import { useDocumentHead } from '../hooks/useDocumentHead';
import { useLeagueSeasonNames } from '../hooks/useLeagueSeasonNames';

type LeagueOption = {
  league_id: number;
  code: string;
  name: string;
  country_id: number | null;
  competition_type: string | null;
};
type CountryOption = { country_id: number; name: string; code: string | null };
type SeasonOption = { season_id: number; label: string; start_year: number; end_year: number };

const selectClass =
  'w-full border border-chalk-300 rounded px-2.5 py-2 text-sm bg-white focus:border-pitch-700';
const labelClass = 'block text-xs sm:text-sm font-medium text-ink-700 mb-1';

export default function LeagueTable() {
  useDocumentHead({
    title: 'League Tables',
    description: 'Current league standings across English and European football, built directly from match results.',
    path: '/football/table',
  });

  const teamSlugs = useTeamSlugs();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlLeagueId = searchParams.get('league') ? Number(searchParams.get('league')) : null;
  const urlSeasonId = searchParams.get('season') ? Number(searchParams.get('season')) : null;
  const urlCountryId = searchParams.get('country') ? Number(searchParams.get('country')) : null;

  const [leagues, setLeagues] = useState<LeagueOption[]>([]);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [seasons, setSeasons] = useState<SeasonOption[]>([]);
  // null = not loaded (or lookup failed): fall back to every league division
  // rather than hiding everything.
  const [leagueIdsWithResults, setLeagueIdsWithResults] = useState<Set<number> | null>(null);

  const [countryId, setCountryId] = useState<number | null>(urlCountryId);
  const [leagueId, setLeagueId] = useState<number | null>(urlLeagueId);
  const [seasonId, setSeasonId] = useState<number | null>(urlSeasonId);

  const [rows, setRows] = useState<LeagueTableRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cup competitions don't have a standings table in this app's model --
  // only ever offer proper leagues here (the Fixtures/Raw Data pages are
  // where cup fixtures/results live).
  // Only divisions with at least one result -- a table with no matches
  // behind it is just an empty page.
  const leagueDivisions = useMemo(
    () =>
      leagues.filter(
        (l) => l.competition_type === 'league' && (!leagueIdsWithResults || leagueIdsWithResults.has(l.league_id))
      ),
    [leagues, leagueIdsWithResults]
  );
  // Country options follow the divisions: a country appears only if it has
  // a division with results (getCountries' relevance order is kept).
  const countriesWithResults = useMemo(
    () => countries.filter((c) => leagueDivisions.some((l) => l.country_id === c.country_id)),
    [countries, leagueDivisions]
  );
  const filteredLeagues = useMemo(
    () => leagueDivisions.filter((l) => !countryId || l.country_id === countryId),
    [leagueDivisions, countryId]
  );

  useEffect(() => {
    getLeagues().then((data) => {
      const loaded = (data ?? []) as LeagueOption[];
      setLeagues(loaded);
      setLeagueId(
        (current) => current ?? loaded.find((l) => l.code === 'E0' && l.competition_type === 'league')?.league_id ?? null
      );
    });
    getCountries().then((data) => setCountries(data ?? []));
    getLeagueIdsWithResults()
      .then((ids) => setLeagueIdsWithResults(new Set(ids)))
      .catch(() => setLeagueIdsWithResults(null));
    getSeasons().then((data) => {
      const loaded = data ?? [];
      setSeasons(loaded);
      setSeasonId((current) => current ?? loaded[0]?.season_id ?? null);
    });
  }, []);

  // A country from the URL (or an old link) with no results falls back to
  // All countries rather than leaving an empty Division list.
  useEffect(() => {
    if (!countryId || countries.length === 0 || leagues.length === 0) return;
    if (!countriesWithResults.some((c) => c.country_id === countryId)) setCountryId(null);
  }, [countryId, countries, leagues, countriesWithResults]);

  // Keep the current Division valid against the Country filter, same
  // pattern as the Fixtures/Raw Data pages.
  useEffect(() => {
    if (filteredLeagues.length === 0) return;
    if (leagueId && filteredLeagues.some((l) => l.league_id === leagueId)) return;
    setLeagueId(filteredLeagues[0].league_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredLeagues]);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (countryId) params.country = String(countryId);
    if (leagueId) params.league = String(leagueId);
    if (seasonId) params.season = String(seasonId);
    setSearchParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryId, leagueId, seasonId]);

  useEffect(() => {
    if (!leagueId || !seasonId) {
      setRows(null);
      return;
    }
    setLoading(true);
    setError(null);
    getLeagueTable(leagueId, seasonId)
      .then(setRows)
      .catch((err) => setError(err.message ?? 'Failed to build the table'))
      .finally(() => setLoading(false));
  }, [leagueId, seasonId]);

  // Division names as they were in the chosen season (First Division, not
  // Championship, for 1998/99); today's name until loaded.
  const eraNames = useLeagueSeasonNames(seasonId);

  const anyDeductions = rows?.some((r) => r.pointsAdjustment !== 0) ?? false;
  const isSplit = rows?.some((r) => r.splitGroup != null) ?? false;
  const anyHalving = rows?.some((r) => r.splitAdjustment !== 0) ?? false;
  const perGame = rows?.some((r) => r.rankedOn === 'points per game') ?? false;

  // Table or timelapse (Chris). The timelapse's data loads only when chosen,
  // keyed by division and season so a stale race is never shown.
  const selectedLeague = leagues.find((l) => l.league_id === leagueId);
  const selectedSeason = seasons.find((x) => x.season_id === seasonId);
  const reported = useKeyedFetch(leagueId && seasonId ? `${leagueId}:${seasonId}` : null, () => getReportedUnconfirmed(leagueId as number, seasonId as number));
  const seasonPagePath = selectedLeague && selectedSeason ? seasonPathByCode(selectedLeague.code, selectedSeason.start_year) : null;
  const [view, setView] = useState<'table' | 'timelapse'>(searchParams.get('view') === 'timelapse' ? 'timelapse' : 'table');
  const raceKey = leagueId && seasonId ? `${leagueId}-${seasonId}` : null;
  const [race, setRace] = useState<{ key: string; frames: number; series: RaceSeries[] } | { key: string; error: true } | null>(null);
  useEffect(() => {
    if (view !== 'timelapse' || !raceKey || !leagueId || !seasonId) return;
    let cancelled = false;
    getPointsRace(leagueId, seasonId)
      .then((r) => { if (!cancelled) setRace({ key: raceKey, ...r }); })
      .catch(() => { if (!cancelled) setRace({ key: raceKey, error: true }); });
    return () => { cancelled = true; };
  }, [view, raceKey, leagueId, seasonId]);
  const raceReady = race && race.key === raceKey ? race : null;
  function chooseView(v: 'table' | 'timelapse') {
    setView(v);
    const next = new URLSearchParams(searchParams); if (v === 'timelapse') next.set('view', 'timelapse'); else next.delete('view'); setSearchParams(next, { replace: true });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl uppercase tracking-wide">League Table</h1>
        <p className="text-ink-500 mt-1">
          Standings from results so far, with points deductions and each league's own ranking rules applied.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl">
        <div>
          <label htmlFor="table-country" className={labelClass}>Country</label>
          <select
            id="table-country"
            value={countryId ?? ''}
            onChange={(e) => setCountryId(e.target.value ? Number(e.target.value) : null)}
            className={selectClass}
          >
            <option value="">All countries</option>
            {countriesWithResults.map((c) => (
              <option key={c.country_id} value={c.country_id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="table-division" className={labelClass}>Division</label>
          <select
            id="table-division"
            value={leagueId ?? ''}
            onChange={(e) => setLeagueId(e.target.value ? Number(e.target.value) : null)}
            className={selectClass}
          >
            <option value="">Select&hellip;</option>
            {filteredLeagues.map((l) => (
              <option key={l.league_id} value={l.league_id}>
                {l.code} &mdash; {eraNames.get(l.league_id) ?? l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="table-season" className={labelClass}>Season</label>
          <select
            id="table-season"
            value={seasonId ?? ''}
            onChange={(e) => setSeasonId(e.target.value ? Number(e.target.value) : null)}
            className={selectClass}
          >
            <option value="">Select&hellip;</option>
            {seasons.map((s) => (
              <option key={s.season_id} value={s.season_id}>
                {s.start_year}/{String(s.end_year).slice(2)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="border border-loss-600 bg-loss-600/10 text-loss-700 px-4 py-3 rounded">{error}</div>
      )}

      {rows && rows.length > 0 && (
        <div role="group" aria-label="View" className="flex gap-2">
          {(['table', 'timelapse'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)}
              className={['text-sm rounded px-3 py-1 border', view === v ? 'bg-pitch-800 text-chalk-100 border-pitch-800' : 'border-chalk-300 text-ink-700 hover:bg-chalk-200'].join(' ')}>
              {v === 'table' ? 'Table' : 'Timelapse'}
            </button>
          ))}
          {seasonPagePath && (
            <Link to={seasonPagePath} className="self-center ml-auto text-sm text-pitch-800 underline underline-offset-2">
              Season story and statistics
            </Link>
          )}
        </div>
      )}

      {view === 'timelapse' && rows && rows.length > 0 && (
        <div className="border border-chalk-300 rounded-lg bg-white p-4">
          {!raceReady && <p className="text-ink-500 font-mono text-sm">Building the timelapse&hellip;</p>}
          {raceReady && 'error' in raceReady && <p className="text-ink-700">The timelapse could not be loaded just now.</p>}
          {raceReady && 'series' in raceReady && (
            <Timelapse
              series={raceReady.series}
              measure="Points"
              top={raceReady.series.length}
              stepMs={450}
              frameLabel={(i) => `After ${i + 1} ${i === 0 ? 'game' : 'games'}`}
            />
          )}
        </div>
      )}

      {loading && <p className="text-ink-500 font-mono text-sm">Building table&hellip;</p>}

      {!loading && rows && rows.length === 0 && (
        <p className="text-ink-500">No results yet for this division/season.</p>
      )}

      {view === 'table' && !loading && rows && rows.length > 0 && (
        <div className="border border-chalk-300 rounded-lg overflow-hidden bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-pitch-900 text-chalk-100">
              <tr>
                <th className="text-right font-display uppercase text-xs tracking-wide px-3 py-2 w-10">#</th>
                <th className="text-left font-display uppercase text-xs tracking-wide px-3 py-2">Team</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">P</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">W</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">D</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">L</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">GF</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">GA</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-2 py-2">GD</th>
                <th className="text-center font-display uppercase text-xs tracking-wide px-3 py-2">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk-200">
              {rows.map((r, i) => (
                <tr
                  key={r.team_id}
                  className={[
                    'hover:bg-chalk-100 transition-colors',
                    i > 0 && r.splitGroup != null && r.splitGroup !== rows[i - 1].splitGroup ? 'border-t-2 border-t-pitch-800' : '',
                  ].join(' ')}
                >
                  <td className="px-3 py-2 text-right font-mono text-xs text-ink-500">{i + 1}</td>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    <TeamLink slug={teamSlugs.get(r.team_id)} from="league_table">
                      {r.team_name}
                    </TeamLink>
                  </td>
                  <td className="px-2 py-2 text-center font-mono text-xs">{r.played}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs">{r.won}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs">{r.drawn}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs">{r.lost}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs text-ink-500">{r.goalsFor}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs text-ink-500">{r.goalsAgainst}</td>
                  <td className="px-2 py-2 text-center font-mono text-xs text-ink-500">
                    {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                  </td>
                  <td className="px-3 py-2 text-center font-mono font-bold">
                    {r.points}
                    {r.pointsAdjustment !== 0 && (
                      <span
                        className="ml-1 text-[10px] font-medium text-loss-700 align-top"
                        title={r.deductions.map((d) => d.reason).filter(Boolean).join('; ') || undefined}
                      >
                        ({r.pointsAdjustment > 0 ? '+' : ''}
                        {r.pointsAdjustment})
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {(isSplit || perGame) && (
            <div className="px-4 py-3 border-t border-chalk-300 bg-chalk-100 text-xs text-ink-500 space-y-1">
              {isSplit && (
                <p>
                  Split season: after the regular season the clubs play on in groups and keep their group&rsquo;s places
                  (lines mark the groups){anyHalving ? '; points were halved at the split, as the league does' : ''}.
                  Play-off ties for European places are not counted.
                </p>
              )}
              {perGame && <p>This season was cut short, so clubs are ranked on points per game.</p>}
            </div>
          )}

          {reported.data && reported.data.length > 0 && (
            <div className="px-4 py-3 border-t border-chalk-300 bg-chalk-100 text-xs text-ink-700 space-y-1" data-testid="reported-results">
              <p className="font-medium">
                {`${reported.data.length} provisional ${reported.data.length === 1 ? 'result' : 'results'}, not yet in this table (awaiting confirmation from the results feed):`}
              </p>
              {reported.data.map((r) => (
                <p key={r.fixture_id}>
                  {`${formatMatchDate(r.kickoff_date)}: ${r.home_team_name} ${r.home_goals}\u2013${r.away_goals} ${r.away_team_name}`}
                </p>
              ))}
            </div>
          )}

          {anyDeductions && (
            <div className="px-4 py-3 border-t border-chalk-300 bg-chalk-100 text-xs text-ink-500 space-y-1">
              {rows
                .filter((r) => r.pointsAdjustment !== 0)
                .flatMap((r) => r.deductions.map((d) => ({ team: r.team_name, ...d })))
                .map((d) => (
                  <p key={d.deduction_id}>
                    <span className="font-medium text-ink-700">{d.team}</span>:{' '}
                    {d.points > 0 ? '+' : ''}
                    {d.points} pts{d.reason ? ` \u2014 ${d.reason}` : ''}
                  </p>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
