// /fpl/fixture/:fixtureId (11 Dec 2026 site tidy): a match has one page,
// /football/matches/:slug, which now carries the FPL player projections. Old
// links are sent there; a fixture without a match page shows the section alone.
import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import FplMatchSection from '../../components/fpl/FplMatchSection';
import { useNoindex } from '../../hooks/useNoindex';
import NotFoundPage from '../NotFoundPage';

export default function FixtureProjectionPage() {
  const { fixtureId } = useParams<{ fixtureId: string }>();
  const id = fixtureId ? Number(fixtureId) : NaN;
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  useNoindex(true);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    let live = true;
    supabase.from('fixtures').select('slug').eq('fixture_id', id).maybeSingle()
      .then(({ data }) => { if (live) setSlug((data as { slug: string | null } | null)?.slug ?? null); }, () => { if (live) setSlug(null); });
    return () => { live = false; };
  }, [id]);

  if (!Number.isFinite(id)) return <NotFoundPage />;
  if (slug === undefined) return <p className="text-ink-500 font-mono text-sm">Loading&hellip;</p>;
  if (slug) return <Navigate to={`/football/matches/${slug}#fpl-players`} replace />;
  return <FplMatchSection fixtureId={id} standalone />;
}
