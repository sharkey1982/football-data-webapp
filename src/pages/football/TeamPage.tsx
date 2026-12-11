// ============================================================================
// src/pages/football/TeamPage.tsx
//
// Canonical public page for one team (/football/teams/:slug).
//
// Replaces TeamExplorer on this route. TeamExplorer is an interactive
// browse-and-compare tool and stays at /teams; it was never designed to
// render from injected data, so it can't be prerendered. This page can,
// which is the point -- a team's rating and fixtures should be readable
// without running JavaScript.
//
// Accepts initialData for static generation, exactly as PlayerPage and
// MatchPage do.
// ============================================================================

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import {
  getTeamPageBySlug,
  getTeamPageMatches,
  getTeamFplPlayers,
  getTeamStanding,
  getTeamCupTies,
  type TeamCupTie,
  type TeamFplPlayer,
  type TeamStanding,
  type TeamPageProfile,
  type TeamPageMatch,
} from '../../lib/teamPageApi';
import { formatMatchDateWithYear } from '../../lib/formatDate';
import { teamHasFinance } from '../../lib/financeApi';
import { getCurrentFplSeasonId } from '../../lib/currentSeason';
import TeamHistoryPanel from '../../components/TeamHistoryPanel';
import ResultFlag from '../../components/ResultFlag';
import { FormBadge } from '../../components/ScoreChip';
import { chanceText, pointsVsExpected, resultFlag, vsExpectedText, type Outcome } from '../../lib/expectation';
import { hasKickedOff, isPostponed, POSTPONED_LABEL } from '../../lib/fixtureStatus';
import { teamAnswer, todayUk } from '../../lib/answerFirst';
import CommonQuestions, { AnswerLead } from '../../components/CommonQuestions';

/** hasFinance: whether this club has published accounts. Static generation
 *  supplies it from ONE bulk query for every team; when absent the page asks
 *  once on the client. The Finances link appears only when it is true. */
/** standing: the team's row in this season's table (null: none yet). asOf:
 *  the date the opening sentence is stated as of ('YYYY-MM-DD'); the server
 *  renderer sets it so the page and its FAQPage JSON-LD use the same day. */
export type TeamPageData = { profile: TeamPageProfile; matches: TeamPageMatch[]; hasFinance?: boolean; fplPlayers?: TeamFplPlayer[]; standing?: TeamStanding | null; asOf?: string };

export default function TeamPage({ initialData }: { initialData?: TeamPageData } = {}) {
  const { slug } = useParams<{ slug: string }>();
  const [hasFinance, setHasFinance] = useState<boolean | null>(initialData?.hasFinance ?? null);
  const [profile, setProfile] = useState<TeamPageProfile | null>(initialData?.profile ?? null);
  const [matches, setMatches] = useState<TeamPageMatch[]>(initialData?.matches ?? []);
  const [loading, setLoading] = useState(!initialData);
  const [notFound, setNotFound] = useState(false);
  // The club's FPL players: static generation supplies them, otherwise one
  // client read. They give every FPL player page a link from its club
  // (7 Oct 2026 SEO audit: those pages had no link in server HTML).
  const [fplPlayers, setFplPlayers] = useState<TeamFplPlayer[] | null>(initialData?.fplPlayers ?? null);
  // undefined: not loaded yet; null: no row this season.
  const [standing, setStanding] = useState<TeamStanding | null | undefined>(initialData ? (initialData.standing ?? null) : undefined);

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setNotFound(false);
      try {
        const p = await getTeamPageBySlug(slug);
        if (cancelled) return;
        if (!p) {
          setNotFound(true);
          return;
        }
        setProfile(p);
        const m = await getTeamPageMatches(p.team_id, p.league_id);
        if (!cancelled) setMatches(m);
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, initialData]);

  // Must sit with the other hooks, BEFORE the early returns below: a hook
  // after a conditional return runs on some renders and not others, which
  // React rejects.
  useEffect(() => {
    if (hasFinance !== null || !profile) return;
    let cancelled = false;
    teamHasFinance(profile.team_id)
      .then((v) => { if (!cancelled) setHasFinance(v); })
      .catch(() => { if (!cancelled) setHasFinance(false); });
    return () => { cancelled = true; };
  }, [hasFinance, profile]);

  useEffect(() => {
    if (fplPlayers !== null || !profile) return;
    let cancelled = false;
    getCurrentFplSeasonId()
      .then((seasonId) => getTeamFplPlayers(profile.team_id, seasonId))
      .then((rows) => { if (!cancelled) setFplPlayers(rows); })
      .catch(() => { if (!cancelled) setFplPlayers([]); });
    return () => { cancelled = true; };
  }, [fplPlayers, profile]);

  // Cup ties this season: always one client read (static generation leaves
  // them out). A failed read hides the section.
  const [cupTies, setCupTies] = useState<TeamCupTie[] | null>(null);
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    getTeamCupTies(profile.team_id)
      .then((rows) => { if (!cancelled) setCupTies(rows); })
      .catch(() => { if (!cancelled) setCupTies([]); });
    return () => { cancelled = true; };
  }, [profile]);

  useEffect(() => {
    if (standing !== undefined || !profile) return;
    let cancelled = false;
    getTeamStanding(profile.team_id, profile.league_id)
      .then((s) => { if (!cancelled) setStanding(s); })
      .catch(() => { if (!cancelled) setStanding(null); });
    return () => { cancelled = true; };
  }, [standing, profile]);

  useDocumentHead({
    title: profile ? `${profile.display_name} \u2014 ratings & fixtures` : 'Team',
    description: profile
      ? `Model ratings, results and predicted fixtures for ${profile.display_name}.`
      : 'Team ratings and fixtures.',
    path: slug ? `/football/teams/${slug}` : '/football/teams',
  });

  if (loading) return <p className="text-ink-500 font-mono text-sm">Loading&hellip;</p>;

  if (notFound || !profile) {
    return (
      <div>
        <h1 className="font-display uppercase tracking-wide text-2xl text-ink-900">Team not found</h1>
        <p className="text-ink-700 mt-2">
          No team matches that address.{' '}
          <Link to="/football/teams" className="text-pitch-800 underline underline-offset-2">
            Browse all teams
          </Link>
          .
        </p>
      </div>
    );
  }

  // A played fixture stays in the results while its score is awaited:
  // football-data confirms lower-league results up to three days later.
  const played = matches.filter((m) => m.goals_for != null || hasKickedOff(m.status));
  const upcoming = matches.filter((m) => !hasKickedOff(m.status)).slice(0, 5);
  const outcome = (m: TeamPageMatch): Outcome | null =>
    m.goals_for == null || m.goals_against == null ? null : m.goals_for > m.goals_against ? 'W' : m.goals_for < m.goals_against ? 'L' : 'D';
  const vsExpected = pointsVsExpected(played.map((m) => ({ outcome: outcome(m), win: m.win_chance, draw: m.draw_chance })));
  const anyChance = played.some((m) => m.win_chance != null);
  const answer = teamAnswer(profile, matches, standing ?? null, initialData?.asOf ?? todayUk());

  return (
    <article className="space-y-6">
      <header>
        <h1 className="font-display uppercase tracking-wide text-3xl text-ink-900">{profile.display_name}</h1>
        {profile.league_name && <p className="text-ink-700 mt-1">{profile.league_name}</p>}
        <AnswerLead text={answer.lead} />
        {hasFinance && (
          <p className="mt-2">
            <Link to={`/football/teams/${profile.slug}/finances`} className="inline-block rounded border border-pitch-700 px-3 py-1 text-sm text-pitch-800 hover:border-amber-500">
              Finances &rarr;
            </Link>
          </p>
        )}
        {profile.fitted_at && (
          <p className="text-xs text-ink-500 font-mono mt-2">
            Ratings from the model fit of{' '}
            <time dateTime={profile.fitted_at}>{formatMatchDateWithYear(profile.fitted_at.slice(0, 10))}</time>
          </p>
        )}
      </header>

      {/* The next game, one tap from its prediction (Chris, 4 Dec 2026: the
          page didn't point to the Bournemouth v Hull prediction). */}
      {upcoming[0]?.slug && !isPostponed(upcoming[0].status) && (
        <Link
          to={`/football/matches/${upcoming[0].slug}`}
          data-testid="team-next-match"
          className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-chalk-300/60 transition hover:ring-amber-500"
        >
          <span className="min-w-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-pitch-800">Next match</span>
            <span className="block font-semibold text-ink-900">
              {upcoming[0].is_home ? `${profile.display_name} v ${upcoming[0].opponent_name}` : `${upcoming[0].opponent_name} v ${profile.display_name}`}
            </span>
            <span className="block text-xs text-ink-500">
              {formatMatchDateWithYear(upcoming[0].kickoff_date)}
              {upcoming[0].predicted_goals_for != null && upcoming[0].predicted_goals_against != null && (
                <> &middot; predicted {upcoming[0].predicted_goals_for.toFixed(1)}&ndash;{upcoming[0].predicted_goals_against.toFixed(1)} ({profile.display_name} first)</>
              )}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-pitch-800">Preview &rarr;</span>
        </Link>
      )}

      {profile.goals_for_per_game != null && profile.goals_against_per_game != null && (
        <section>
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Model rating</h2>
          <p className="text-ink-700 mt-1 max-w-prose">
            Against an average opponent on neutral ground, the model expects {profile.display_name} to score{' '}
            <strong>{profile.goals_for_per_game.toFixed(2)}</strong> and concede{' '}
            <strong>{profile.goals_against_per_game.toFixed(2)}</strong> goals per game.
            {profile.is_estimated && (
              <> This is an estimated rating — {profile.display_name} don&rsquo;t yet have enough matches in this division to fit directly.</>
            )}
          </p>
        </section>
      )}

      <section>
        <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Next fixtures</h2>
        {upcoming.length === 0 ? (
          <p className="text-ink-500 text-sm mt-1">No upcoming fixtures.</p>
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm border border-chalk-300 rounded-lg overflow-hidden">
              <thead className="bg-chalk-200 text-ink-500">
                <tr>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Date</th>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Opponent</th>
                  <th scope="col" className="text-right font-medium text-xs px-3 py-2">Predicted</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((m, i) => (
                  <tr key={`${m.kickoff_date}-${m.opponent_name}`} className={i % 2 === 1 ? 'bg-chalk-100/60' : undefined}>
                    <td className="px-3 py-1.5 text-xs whitespace-nowrap">
                      <time dateTime={m.kickoff_date}>{formatMatchDateWithYear(m.kickoff_date)}</time>
                    </td>
                    <td className="px-3 py-1.5 text-xs">
                      {m.slug ? (
                        <Link to={`/football/matches/${m.slug}`} className="text-pitch-800 underline underline-offset-2">
                          {m.opponent_name}
                        </Link>
                      ) : (
                        m.opponent_name
                      )}{' '}
                      <span className="text-ink-500">({m.is_home ? 'H' : 'A'})</span>
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums">
                      {isPostponed(m.status)
                        ? <span className="font-sans text-ink-500">{POSTPONED_LABEL}</span>
                        : m.predicted_goals_for != null
                        ? `${m.predicted_goals_for.toFixed(1)}\u2013${m.predicted_goals_against?.toFixed(1)}`
                        : '\u2014'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        {/* Newest first, each score with a W/D/L badge (Chris, 4 Dec 2026). */}
        <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Results this season</h2>
        {vsExpected.played > 0 && (
          <p className="text-sm text-ink-700 mt-1" data-testid="team-vs-expected">
            {vsExpectedText(vsExpected, 'points')}
          </p>
        )}
        {played.length === 0 ? (
          <p className="text-ink-500 text-sm mt-1">No results yet.</p>
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm border border-chalk-300 rounded-lg overflow-hidden">
              <thead className="bg-chalk-200 text-ink-500">
                <tr>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Date</th>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Opponent</th>
                  {anyChance && <th scope="col" className="text-right font-medium text-xs px-3 py-2" title="Chance of winning before kick-off, from the betting market">Win chance</th>}
                  <th scope="col" className="text-right font-medium text-xs px-3 py-2">Score</th>
                </tr>
              </thead>
              <tbody>
                {[...played].reverse().map((m, i) => (
                  <tr key={`${m.kickoff_date}-${m.opponent_name}`} className={i % 2 === 1 ? 'bg-chalk-100/60' : undefined}>
                    <td className="px-3 py-1.5 text-xs whitespace-nowrap">
                      <time dateTime={m.kickoff_date}>{formatMatchDateWithYear(m.kickoff_date)}</time>
                    </td>
                    <td className="px-3 py-1.5 text-xs">
                      {m.slug ? (
                        <Link to={`/football/matches/${m.slug}`} className="text-pitch-800 underline underline-offset-2">
                          {m.opponent_name}
                        </Link>
                      ) : (
                        m.opponent_name
                      )}{' '}
                      <span className="text-ink-500">({m.is_home ? 'H' : 'A'})</span>
                    </td>
                    {anyChance && <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums text-ink-500">{chanceText(m.win_chance)}</td>}
                    <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {m.goals_for != null ? (
                        <>
                          {outcome(m) && <span className="mr-2 align-middle"><FormBadge result={outcome(m)!} /></span>}
                          {m.goals_for}&ndash;{m.goals_against}
                          <ResultFlag kind={resultFlag(m.win_chance, outcome(m))} chance={m.win_chance} />
                        </>
                      ) : m.reported_goals_for != null ? (
                        <span title="Provisional: full-time score, awaiting confirmation">
                          {m.reported_goals_for}&ndash;{m.reported_goals_against}
                          <span className="font-sans text-ink-500"> (provisional)</span>
                        </span>
                      ) : (
                        <span className="font-sans text-ink-500">Result to follow</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {anyChance && (
          <p className="text-xs text-ink-500 mt-2 max-w-prose">
            Win chance: from the average closing betting odds, margin removed. Upset: won with under a one-in-three chance. Shock: lost with over a two-in-three chance. Expected points add up 3 &times; win chance + draw chance.
          </p>
        )}
      </section>

      {cupTies && cupTies.length > 0 && (
        <section data-testid="team-cup-ties">
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Cup ties this season</h2>
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm border border-chalk-300 rounded-lg overflow-hidden">
              <thead className="bg-chalk-200 text-ink-500">
                <tr>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Date</th>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Competition</th>
                  <th scope="col" className="text-left font-medium text-xs px-3 py-2">Opponent</th>
                  <th scope="col" className="text-right font-medium text-xs px-3 py-2">Score</th>
                </tr>
              </thead>
              <tbody>
                {[...cupTies].sort((a, b) => b.match_date.localeCompare(a.match_date)).map((m, i) => (
                  <tr key={`${m.match_date}-${m.competition}-${m.opponent_name}`} className={i % 2 === 1 ? 'bg-chalk-100/60' : undefined}>
                    <td className="px-3 py-1.5 text-xs whitespace-nowrap">
                      <time dateTime={m.match_date}>{formatMatchDateWithYear(m.match_date)}</time>
                    </td>
                    <td className="px-3 py-1.5 text-xs">{m.competition}</td>
                    <td className="px-3 py-1.5 text-xs">
                      {m.slug ? (
                        <Link to={`/football/matches/${m.slug}`} className="text-pitch-800 underline underline-offset-2">
                          {m.opponent_name}
                        </Link>
                      ) : (
                        m.opponent_name
                      )}{' '}
                      <span className="text-ink-500">({m.is_home ? 'H' : 'A'})</span>
                    </td>
                    <td className="px-3 py-1.5 text-right text-xs">
                      <span className="font-mono tabular-nums whitespace-nowrap">
                        {m.goals_for != null && m.goals_against != null && (
                          <span className="mr-2 align-middle">
                            <FormBadge result={m.goals_for > m.goals_against ? 'W' : m.goals_for < m.goals_against ? 'L' : 'D'} />
                          </span>
                        )}
                        {m.goals_for}&ndash;{m.goals_against}
                        {m.went_through != null && <span className="font-sans text-ink-500"> {m.went_through ? 'through' : 'out'}</span>}
                      </span>
                      {m.note && <span className="block text-ink-500" data-testid="cup-decision">{m.note}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-500 mt-2">Score is this club&rsquo;s goals first.</p>
        </section>
      )}

      <TeamHistoryPanel teamId={profile.team_id} teamName={profile.display_name} teamSlug={slug} />

      {fplPlayers && fplPlayers.length > 0 && (
        <section data-testid="team-fpl-players">
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Fantasy Premier League players</h2>
          <p className="text-sm text-ink-700 mt-1">Each player&rsquo;s projected points, expected minutes and record this season.</p>
          <dl className="mt-2 space-y-1.5 text-sm">
            {['Goalkeeper', 'Defender', 'Midfielder', 'Forward'].map((pos) => {
              const list = fplPlayers.filter((p) => p.position === pos);
              if (list.length === 0) return null;
              return (
                <div key={pos} className="flex flex-wrap gap-x-1">
                  <dt className="text-ink-500 w-28 shrink-0">{`${pos}s`}</dt>
                  <dd className="flex-1 min-w-0">
                    {list.map((p, i) => (
                      <span key={p.slug}>
                        {i > 0 && ', '}
                        <Link to={`/fpl/players/${p.slug}`} className="text-pitch-800 underline underline-offset-2">{p.name}</Link>
                      </span>
                    ))}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}

      <CommonQuestions faqs={answer.faqs} />

      <nav aria-label="Related pages" className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <Link to="/football/teams" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          Explore all teams
        </Link>
        <Link to="/football/team-strength" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          Team strength ratings
        </Link>
        <Link to="/football/table" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          League table
        </Link>
      </nav>
    </article>
  );
}
