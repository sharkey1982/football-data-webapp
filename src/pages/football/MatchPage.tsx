// ============================================================================
// src/pages/football/MatchPage.tsx
//
// Canonical public page for one fixture (/football/matches/:slug).
//
// Answers, in plain crawlable HTML, the questions the model can actually
// answer about a specific match: what probability it assigns to each
// outcome, and what the most likely exact score is. Those are stated in
// prose AND in a table -- a probability that exists only as a shaded
// cell in a heatmap can't be read by anything that doesn't render.
//
// The prediction shown is the one frozen on the fixture itself, so for a
// played match this page genuinely says "this is what we forecast before
// kickoff" next to what actually happened, rather than a retrospectively
// recomputed number.
// ============================================================================

import { TeamLink } from '../../components/EntityLinks';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { getMatchBySlug, marketRecordSentence, mostLikelyScore, type MatchPagePrediction } from '../../lib/matchPageApi';
import { formatMatchDateWithYear } from '../../lib/formatDate';
import { getFixtureBroadcast, broadcastToOffer, type FixtureBroadcast } from '../../lib/broadcastsApi';
import WatchOptions from '../../components/WatchOptions';
import { getActivePartners, type AffiliatePartner } from '../../lib/commercialLinks';
import { hasKickedOff, isPostponed } from '../../lib/fixtureStatus';
import { matchAnswer } from '../../lib/answerFirst';
import { decisionNote } from '../../lib/cupDecision';
import CommonQuestions, { AnswerLead } from '../../components/CommonQuestions';

const FplMatchSection = lazy(() => import('../../components/fpl/FplMatchSection'));

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  });
}

/** Injected by the static-site generator -- see PlayerPage's equivalent
 * for the reasoning. Absent in the browser, where the page fetches as
 * before. */
export default function MatchPage({ initialData }: { initialData?: MatchPagePrediction } = {}) {
  const { slug } = useParams<{ slug: string }>();
  const [match, setMatch] = useState<MatchPagePrediction | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [notFound, setNotFound] = useState(false);
  // Static generation supplies the UK broadcast rows; the browser fetches them.
  const [broadcasts, setBroadcasts] = useState<FixtureBroadcast[]>(initialData?.broadcasts ?? []);
  const [streamingPartners, setStreamingPartners] = useState<AffiliatePartner[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setNotFound(false);
      try {
        const m = await getMatchBySlug(slug);
        if (cancelled) return;
        if (!m) setNotFound(true);
        else setMatch(m);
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

  // Independent of the prediction load above (and of initialData -- static
  // generation covers the prediction only) so a broadcast-data hiccup can
  // never take down the page's core reason for existing. No row at all
  // means not yet determined -- rendered as no section, not a guess.
  useEffect(() => {
    if (!match?.fixture_id) return;
    let live = true;
    getFixtureBroadcast(match.fixture_id)
      .then((b) => live && setBroadcasts(b))
      .catch(() => live && setBroadcasts([]));
    return () => {
      live = false;
    };
  }, [match?.fixture_id]);

  // Independent of everything else on the page, same reasoning as the
  // broadcast fetch above: a problem resolving affiliate links must never
  // take down the page, and with no active partners (the common case
  // today) every watch link just falls back to its canonical URL.
  useEffect(() => {
    let live = true;
    getActivePartners('streaming', 'club')
      .then((p) => live && setStreamingPartners(p))
      .catch(() => live && setStreamingPartners([]));
    return () => {
      live = false;
    };
  }, []);

  const title = match ? `${match.home_team_name} v ${match.away_team_name}` : 'Match prediction';
  // UK-only for now (the schema already supports other markets -- see
  // broadcastsApi.ts); shown in metadata only once real data exists, so
  // this never generates a page that promises a broadcaster it doesn't know.
  const confirmedBroadcast = broadcasts.filter((b) => b.status === 'confirmed_broadcast');
  const notTelevised = broadcasts.some((b) => b.status === 'confirmed_not_televised');
  const tvSuffix = confirmedBroadcast.length > 0
    ? ` Watch on ${[...new Set(confirmedBroadcast.map((b) => b.broadcaster))].join(' or ')} in the UK.`
    : '';

  // BroadcastEvent structured data: the same machine-readable shape
  // streaming guides use, so both classic rich results and an AI answer
  // engine can extract "where to watch" as a fact rather than parsing it
  // out of prose. Only emitted once there's a real confirmed broadcast --
  // never for "not yet determined", same rule as the visible section above.
  const broadcastJsonLd = match && confirmedBroadcast.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'BroadcastEvent',
        name: title,
        startDate: match.kickoff_date,
        isLiveBroadcast: true,
        videoFormat: 'HD',
        publishedOn: confirmedBroadcast.map((b) => ({
          '@type': 'BroadcastService',
          name: b.channel ?? b.broadcaster ?? undefined,
          broadcastDisplayName: b.broadcaster ?? undefined,
        })),
      }
    : undefined;

  useDocumentHead({
    title: match ? `${title} \u2014 prediction` : title,
    description: match
      ? `Model prediction for ${title} on ${formatMatchDateWithYear(match.kickoff_date)}: outcome probabilities, expected goals and the most likely scoreline.${tvSuffix}`
      : 'Football match prediction.',
    path: slug ? `/football/matches/${slug}` : '/football',
    jsonLd: broadcastJsonLd,
  });

  if (loading) return <p className="text-ink-500 font-mono text-sm">Loading&hellip;</p>;

  if (notFound || !match) {
    return (
      <div>
        <h1 className="font-display uppercase tracking-wide text-2xl text-ink-900">Match not found</h1>
        <p className="text-ink-700 mt-2">
          No fixture matches that address.{' '}
          <Link to="/football/fixtures" className="text-pitch-800 underline underline-offset-2">
            Browse all fixtures
          </Link>
          .
        </p>
      </div>
    );
  }

  const likely = match.model ? mostLikelyScore(match.model) : null;
  const market = match.market ?? null;
  const recordSentence = marketRecordSentence(match.marketRecord, match.league_name);
  const played = match.status === 'played' && match.actual_home_goals != null;
  const decision =
    match.decision && match.home_team_id != null && match.away_team_id != null
      ? decisionNote(match.decision, {
          homeTeamId: match.home_team_id,
          awayTeamId: match.away_team_id,
          homeName: match.home_team_name,
          awayName: match.away_team_name,
        })
      : null;
  const answer = matchAnswer(match, broadcasts);

  return (
    <article className="space-y-6">
      <header>
        <h1 className="font-display uppercase tracking-wide text-3xl text-ink-900">
          <TeamLink slug={match.home_team_slug} from="match_page">{match.home_team_name}</TeamLink> v{' '}
          <TeamLink slug={match.away_team_slug} from="match_page">{match.away_team_name}</TeamLink>
        </h1>
        <p className="text-ink-700 mt-1">
          {match.league_name}
          {match.matchweek != null && <> &middot; Matchweek {match.matchweek}</>} &middot;{' '}
          <time dateTime={match.kickoff_date}>{formatMatchDateWithYear(match.kickoff_date)}</time>
          {isPostponed(match.status) && <> &middot; <strong className="font-medium text-ink-900">Postponed</strong>, new date to be confirmed</>}
        </p>
        <AnswerLead text={answer.lead} />
        {match.predicted_at && (
          <p className="text-xs text-ink-500 font-mono mt-2">
            Prediction made <time dateTime={match.predicted_at}>{formatTimestamp(match.predicted_at)}</time>
            {match.fit_run_id != null && <> &middot; model fit #{match.fit_run_id}</>}
          </p>
        )}
      </header>

      {/* All three states are shown for an upcoming match -- including
          "not yet confirmed", which is never presented as "not on TV". */}
      {(!played || confirmedBroadcast.length > 0 || notTelevised) && (
        <section aria-label="Where to watch">
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Where to watch (UK)</h2>
          <div className="mt-1">
            <WatchOptions offers={broadcasts.map(broadcastToOffer)} partners={streamingPartners} fixtureId={match.fixture_id} page="match_page" />
          </div>
        </section>
      )}

      {played && (
        <section>
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Result</h2>
          <p className="text-ink-900 mt-1 text-lg">
            {match.home_team_name} {match.actual_home_goals}&ndash;{match.actual_away_goals} {match.away_team_name}
          </p>
          {decision && (
            <p className="text-ink-700 mt-0.5" data-testid="cup-decision">
              {decision}
            </p>
          )}
        </section>
      )}

      {hasKickedOff(match.status) && !played && (
        <section>
          <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Result</h2>
          {match.reported_home_goals != null && match.reported_away_goals != null ? (
            <p className="text-ink-900 mt-1 text-lg">
              {match.home_team_name} {match.reported_home_goals}&ndash;{match.reported_away_goals} {match.away_team_name}
              <span className="block text-sm text-ink-500">Provisional: the full-time score, awaiting confirmation from the results feed.</span>
            </p>
          ) : (
            <p className="text-ink-700 mt-1">{match.status === 'awaiting_result' ? 'Kicked off. Result to follow.' : 'Played. Result to follow.'}</p>
          )}
        </section>
      )}

      {match.model ? (
        <>
          <section>
            <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">
              {played ? 'What the model predicted beforehand' : 'Prediction'}
            </h2>
            <p className="text-ink-700 mt-1 max-w-prose">
              The model {played ? 'gave' : 'gives'} {match.home_team_name} a {match.model.homeWinPct.toFixed(1)}% chance of
              winning, {match.model.drawPct.toFixed(1)}% for a draw, and {match.model.awayWinPct.toFixed(1)}% for{' '}
              {match.away_team_name}. Expected goals: {match.predicted_home_goals?.toFixed(2)} &ndash;{' '}
              {match.predicted_away_goals?.toFixed(2)}.
              {likely && (
                <>
                  {' '}
                  The single most likely scoreline {played ? 'was' : 'is'}{' '}
                  <strong>
                    {likely.home}&ndash;{likely.away}
                  </strong>{' '}
                  at {(likely.probability * 100).toFixed(1)}%.
                </>
              )}
            </p>
          </section>

          <section>
            <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Outcome probabilities</h2>
            <div className="overflow-x-auto mt-2">
              <table className="w-full max-w-md text-sm border border-chalk-300 rounded-lg overflow-hidden">
                <thead className="bg-chalk-200 text-ink-500">
                  <tr>
                    <th scope="col" className="text-left font-medium text-xs px-3 py-2">Outcome</th>
                    <th scope="col" className="text-right font-medium text-xs px-3 py-2">{market ? 'This model' : 'Probability'}</th>
                    {market && <th scope="col" className="text-right font-medium text-xs px-3 py-2">Betting market</th>}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: `${match.home_team_name} win`, model: match.model.homeWinPct, market: market?.home },
                    { label: 'Draw', model: match.model.drawPct, market: market?.draw },
                    { label: `${match.away_team_name} win`, model: match.model.awayWinPct, market: market?.away },
                  ].map((r, i) => (
                    <tr key={r.label} className={i === 1 ? 'bg-chalk-100/60' : undefined}>
                      <th scope="row" className="text-left px-3 py-1.5 font-normal text-xs">{r.label}</th>
                      <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums">{r.model.toFixed(1)}%</td>
                      {market && <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums">{((r.market ?? 0) * 100).toFixed(1)}%</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {market && (
              <p className="text-xs text-ink-500 mt-2 max-w-prose">
                {`Betting market: the average of bookmakers' pre-match odds, with their margin removed (odds as of ${formatTimestamp(market.captured_at)}).`}
              </p>
            )}
            {!market && match.status === 'scheduled' && (
              <p className="text-xs text-ink-500 mt-2 max-w-prose">The betting market&rsquo;s view appears here a few days before kick-off, when bookmakers&rsquo; odds are published.</p>
            )}
            {recordSentence && <p className="text-sm text-ink-700 mt-2 max-w-prose" data-testid="market-record">{recordSentence}</p>}
          </section>
        </>
      ) : (
        <p className="text-ink-500 text-sm">No model prediction is available for this fixture.</p>
      )}

      {/* FPL players for Premier League matches (11 Dec 2026: was a separate
          page, /fpl/fixture/:id). Client-only: it is live projection data. */}
      {mounted && match.league_name === 'Premier League' && (
        <Suspense fallback={null}><FplMatchSection fixtureId={match.fixture_id} /></Suspense>
      )}

      <CommonQuestions faqs={answer.faqs} />

      <nav aria-label="Related pages" className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <TeamLink slug={match.home_team_slug} from="match_page" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          {match.home_team_name}
        </TeamLink>
        <TeamLink slug={match.away_team_slug} from="match_page" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          {match.away_team_name}
        </TeamLink>
        <Link to="/football/fixtures" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          All fixtures &amp; results
        </Link>
        <Link to="/football/team-strength" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          Team strength ratings
        </Link>
        <Link to="/football" className="text-pitch-800 hover:text-pitch-700 underline underline-offset-2">
          Football overview
        </Link>
      </nav>
    </article>
  );
}
