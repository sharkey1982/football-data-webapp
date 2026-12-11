// ============================================================================
// src/pages/sharkfantasy/SharkFantasyPage.tsx   (/shark-fantasy)
//
// Shark Fantasy, the fictional league's fantasy game (design: project doc
// claude/shark-fantasy-design-2026-10-10.md). Admin-only while no universe is
// public; the database enforces that too (the sf_* views return nothing to
// anyone else). Tabs: My team, Round, Leaderboard, Table, Players. State in
// the URL (?u=<universe>&tab=…&r=<round>).
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useAuthOptional } from '../../lib/auth';
import {
  exchangePlayToken,
  loadSeasons, loadSeasonData, loadMyTeam, loadEntryRounds,
  type SfSeason, type SeasonData, type SfMyTeam, type SfEntryRound,
} from '../../lib/sharkFantasyApi';
import TeamTab from './TeamTab';
import RoundTab from './RoundTab';
import LeaderboardTab from './LeaderboardTab';
import TableTab from './TableTab';
import PlayersTab from './PlayersTab';
import { when } from './format';
import TestControls from './TestControls';

const TABS = [
  { id: 'team', label: 'My team' },
  { id: 'round', label: 'Round' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'table', label: 'Table' },
  { id: 'players', label: 'Players' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function SharkFantasyPage() {
  useDocumentHead({
    title: 'Shark Fantasy: free fantasy football against the Shark',
    description: 'Pick eleven players from ten fictional clubs, captain one, and take on the bots and other players every Sunday. Free, with sign-in by email link.',
    path: '/shark-fantasy',
  });
  const auth = useAuthOptional();
  const isAdmin = auth?.isAdmin ?? false;
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'team') as TabId;
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v == null) next.delete(k); else next.set(k, v); }
    setParams(next, { replace: true });
  };

  const [seasons, setSeasons] = useState<SfSeason[] | null>(null);
  const [data, setData] = useState<SeasonData | null>(null);
  const [mine, setMine] = useState<SfMyTeam | null>(null);
  const [myRounds, setMyRounds] = useState<SfEntryRound[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Open to everyone since 11 Dec 2026; test leagues stay admin-only.
  useEffect(() => {
    if (auth?.loading) return;
    loadSeasons().then((list) => setSeasons(isAdmin ? list : list.filter((x) => !x.is_test))).catch((e) => setError(String(e.message ?? e)));
  }, [isAdmin, auth?.loading]);

  // Arrived from the emailed sign-in link: swap its token for a session.
  const [linkError, setLinkError] = useState<string | null>(null);
  const loginToken = params.get('sf_login');
  useEffect(() => {
    if (!loginToken) return;
    exchangePlayToken(loginToken).then((e) => { setLinkError(e); set({ sf_login: null }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginToken]);

  const season = useMemo(() => {
    if (!seasons?.length) return null;
    const u = params.get('u');
    return seasons.find((s) => s.universe_id === u) ?? seasons.find((s) => s.state !== 'done' && !s.is_test) ?? seasons.find((s) => s.state !== 'done') ?? seasons[0];
  }, [seasons, params]);

  const signedIn = !!auth?.session;
  const reload = useCallback(async () => {
    if (!season) return;
    try {
      const [d, m] = await Promise.all([loadSeasonData(season), signedIn ? loadMyTeam(season.season_id) : Promise.resolve(null)]);
      setData(d); setMine(m);
      setMyRounds(m ? await loadEntryRounds(m.entry_id) : []);
      setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [season, signedIn]);
  useEffect(() => { setData(null); void reload(); }, [reload]);


  const round = data && season ? data.rounds.find((r) => r.number === (season.current_round ?? 10)) ?? null : null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-5" data-testid="sf-page">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold text-pitch-800">Play &amp; Learn</p>
          <h1 className="font-display font-black tracking-tight text-4xl text-ink-900">Shark Fantasy</h1>
          {season && data && (
            <p className="text-sm text-ink-700" data-testid="sf-status">
              {season.state === 'done' || !round
                ? `Season ${season.number} over${season.shield_winner ? ` · Shark Shield: ${data.clubs.find((c) => c.club_id === season.shield_winner)?.name ?? season.shield_winner}` : ''}`
                : round.state === 'open'
                  ? `Round ${round.number}${round.kind === 'finals' ? ' (Finals Sunday)' : ''} · deadline ${when(round.deadline_at)}`
                  : `Round ${round.number}${round.kind === 'finals' ? ' (Finals Sunday)' : ''} · locked · kick-off ${when(round.kickoff_at)}`}
            </p>
          )}
        </div>
        {isAdmin && seasons && seasons.length > 1 && (
          <label className="text-sm space-x-2"><span className="text-ink-500">League</span>
            <select className="border border-chalk-300 rounded px-2 py-1 bg-white" value={season?.universe_id ?? ''} onChange={(e) => set({ u: e.target.value, r: null })} data-testid="sf-universe">
              {seasons.map((s) => <option key={s.season_id} value={s.universe_id}>{s.universe} ({s.universe_id}), season {s.number}</option>)}
            </select>
          </label>
        )}
      </header>

      {isAdmin && seasons && (
        <TestControls season={season} onDone={async (u) => {
          const list = await loadSeasons(); setSeasons(list);
          if (u && u !== season?.universe_id) set({ u, r: null }); else await reload();
        }} />
      )}

      <nav className="flex flex-wrap gap-1 border-b border-chalk-300" aria-label="Shark Fantasy">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => set({ tab: t.id === 'team' ? null : t.id })}
            className={`px-3 py-1.5 text-sm rounded-t ${tab === t.id ? 'bg-pitch-800 text-chalk-100' : 'text-ink-700 hover:bg-chalk-200'}`}
            aria-current={tab === t.id ? 'page' : undefined}>{t.label}</button>
        ))}
      </nav>

      <HowToPlay />
      {linkError && <p className="text-sm text-loss-700" role="alert">{linkError}</p>}
      {error && <p className="text-sm text-loss-700" role="alert">{error}</p>}
      {seasons && !seasons.length && <p className="text-sm text-ink-700">No season yet.</p>}
      {season && !data && !error && <p className="text-sm text-ink-500">Loading…</p>}

      {season && data && (
        <>
          {tab === 'team' && <TeamTab season={season} data={data} mine={mine} myRounds={myRounds} round={round} signedIn={signedIn} email={auth?.session?.user?.email ?? ''} onChanged={reload} />}
          {tab === 'round' && <RoundTab season={season} data={data} mine={mine} myRounds={myRounds} round={params.get('r') ? Number(params.get('r')) : null} setRound={(r) => set({ r: String(r) })} onLive={reload} />}
          {tab === 'leaderboard' && <LeaderboardTab data={data} mine={mine} />}
          {tab === 'table' && <TableTab season={season} data={data} />}
          {tab === 'players' && <PlayersTab data={data} />}
        </>
      )}
    </div>
  );
}

/** The rules in five lines, open until you have a team (11 Dec 2026). */
function HowToPlay() {
  return (
    <details className="rounded-xl bg-chalk-100 px-4 py-3 text-sm text-ink-700" data-testid="sf-how-to-play">
      <summary className="cursor-pointer font-bold text-ink-900">How to play</summary>
      <ul className="mt-2 space-y-1 list-disc pl-5">
        <li>Pick 11 players from the ten clubs of the Beat the Shark world, within a budget of £86m. No subs: all eleven play.</li>
        <li>Choose a captain (double points) and a vice-captain in case your captain doesn&rsquo;t play.</li>
        <li>Every Sunday: deadline at noon, kick-off at 3pm, results through the afternoon. One free transfer a round (save up to three), &minus;4 points for each extra, and one Wildcard a season.</li>
        <li>Points work like FPL: appearances, goals, assists, clean sheets, saves and bonus, plus the Shark Rating.</li>
        <li>You play against the Shark&rsquo;s bots and everyone else on the Leaderboard. The clubs and players are fictional; it&rsquo;s free and there&rsquo;s nothing to buy.</li>
      </ul>
    </details>
  );
}
