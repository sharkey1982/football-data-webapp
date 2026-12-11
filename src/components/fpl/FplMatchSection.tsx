// ============================================================================
// src/components/fpl/FplMatchSection.tsx
//
// FPL player projections (and, once played, actual against predicted) for one
// Premier League match. Shown on the match page (/football/matches/:slug) since
// the 11 Dec 2026 site tidy; /fpl/fixture/:id now redirects there.
// ============================================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFplFixtureProjection, getFplActualVsPredicted, type FplFixtureProjection, type FplActualVsPredictedFixture } from '../../lib/fplApi';
import ProjectionSummary from './ProjectionSummary';
import TeamProjectionPanel from './TeamProjectionPanel';
import ActualVsPredictedTable from './ActualVsPredictedTable';
import { friendlyError } from '../../lib/errorMessage';
import NotFoundPage from '../../pages/NotFoundPage';

export default function FplMatchSection({ fixtureId, standalone = false }: { fixtureId: number; standalone?: boolean }) {
  const parsedId = fixtureId;

  const [projection, setProjection] = useState<FplFixtureProjection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noProjectionsYet, setNoProjectionsYet] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [actual, setActual] = useState<FplActualVsPredictedFixture | null>(null);
  const [loadingActual, setLoadingActual] = useState(true);
  const [actualError, setActualError] = useState<string | null>(null);

  const invalidId = !Number.isFinite(parsedId);

  useEffect(() => {
    if (invalidId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNoProjectionsYet(false);
    setNotFound(false);
    getFplFixtureProjection(parsedId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setNotFound(true);
        } else if (data.home.players.length === 0 && data.away.players.length === 0) {
          // Most fixtures don't have a player projection yet -- this is a
          // normal, expected state (the model hasn't been run for them),
          // not a failure, so it's shown as an informational note rather
          // than an error.
          setNoProjectionsYet(true);
          setProjection(data);
        } else {
          setProjection(data);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(friendlyError(e, 'Failed to load projection'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parsedId, invalidId]);

  // Independent of the projection fetch above -- a fixture can have actual
  // (post-match) data with no projection at all, or vice versa, so neither
  // one gates the other.
  useEffect(() => {
    if (invalidId) return;
    let cancelled = false;
    setLoadingActual(true);
    setActualError(null);
    getFplActualVsPredicted(parsedId)
      .then((data) => {
        if (!cancelled) setActual(data);
      })
      .catch((e) => {
        if (!cancelled) setActualError(friendlyError(e, 'Failed to load actual lineup data'));
      })
      .finally(() => {
        if (!cancelled) setLoadingActual(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parsedId, invalidId]);

  // Arrived from an old /fpl/fixture link: bring the section into view once loaded.
  useEffect(() => {
    if (!loading && typeof window !== 'undefined' && window.location.hash === '#fpl-players') {
      document.getElementById('fpl-players')?.scrollIntoView();
    }
  }, [loading]);

  const missing = invalidId || (notFound && !loading && !loadingActual && !actual && !actualError);
  if (missing) return standalone ? <NotFoundPage /> : null;
  // On a match page, say nothing for a fixture FPL doesn't cover.
  if (!standalone && !loading && !loadingActual && !actual && (!projection || noProjectionsYet)) return null;

  const displayError = error;
  const displayLoading = loading;

  return (
    <section id="fpl-players" className="space-y-4" aria-label="FPL player projections">
      {!standalone && <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">FPL players</h2>}

      {displayLoading && <p className="text-ink-500 font-mono text-sm">Loading projection&hellip;</p>}
      {displayError && <p className="text-loss-700 text-sm">{displayError}</p>}

      {!displayLoading && projection && (
        <>
          <ProjectionSummary projection={projection} />
          {noProjectionsYet && (
            <p className="text-sm text-ink-500 bg-chalk-100 border border-chalk-300 rounded-lg px-3 py-2">
              {actual
                ? 'This fixture has been played, so there are no forward-looking player projections for it \u2014 see the actual result below instead.'
                : "Player projections haven't been generated for this fixture yet \u2014 the expected goals above are available, but individual player numbers aren't modelled for every fixture. Try a gameweek that already has them from the "}
              {!actual && (
                <>
                  <Link to="/fpl/match-projections" className="underline hover:text-ink-900">
                    Match Projections
                  </Link>{' '}
                  home page.
                </>
              )}
            </p>
          )}
          {!noProjectionsYet && (
            <div className="space-y-4">
              <TeamProjectionPanel team={projection.home} />
              <TeamProjectionPanel team={projection.away} />
            </div>
          )}
        </>
      )}

      {!loadingActual && actualError && <p className="text-loss-700 text-sm">{actualError}</p>}
      {!loadingActual && !actualError && actual && (
        <div>
          <h2 className="font-display uppercase tracking-wide text-sm text-ink-500 mb-2">Actual result</h2>
          <ActualVsPredictedTable home={actual.home} away={actual.away} />
        </div>
      )}
    </section>
  );
}
