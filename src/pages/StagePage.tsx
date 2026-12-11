// ============================================================================
// src/pages/StagePage.tsx
//
// /football/discover, /fpl/start/predict and the rest. The stage pages
// repeated the section home's list of pages, so since the 11 Dec 2026 site
// tidy a known stage goes to the section home (netlify.toml sends the same
// addresses there with a 301), and anything else under the section is a
// not-found page (noindex).
// ============================================================================

import { Navigate, useParams } from 'react-router-dom';
import { THEMES, type StageKey, type ThemeKey } from '../lib/journey';
import NotFoundPage from './NotFoundPage';

export default function StagePage({ themeKey }: { themeKey: ThemeKey }) {
  const { stage: stageKey } = useParams<{ stage: string }>();
  const theme = THEMES[themeKey];
  const stage = theme.stages.find((s) => s.key === (stageKey as StageKey));
  if (stage) return <Navigate to={theme.hubPath} replace />;
  return <NotFoundPage message="No such section." back={{ to: theme.hubPath, label: `Back to ${theme.title}` }} />;
}
