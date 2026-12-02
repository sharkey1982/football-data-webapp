// ============================================================================
// src/components/ThemeHub.tsx
//
// A section's landing page (Matchday, 2 Dec 2026; Chris: "the landing pages
// are then not as useful as they could be"). The tools themselves, one tap
// away, as short cards grouped under Discover and Predict, instead of two
// doors to stage pages that then listed them. Stage headings still link to
// their stage pages, which keep the fuller explanations. Then trivia and
// the section's game.
// ============================================================================

import { Link } from 'react-router-dom';
import { TriviaCarousel } from './TriviaCarousel';
import type { TriviaFact } from '../lib/landingApi';
import { stagePath, type JourneyTheme } from '../lib/journey';
import { GameCard, type BeatTheSharkGame } from './GameCard';
import BetaChip from './BetaChip';

/** A blurb cut to its first clause, so cards stay two lines on a phone. */
export function shortBlurb(blurb: string | undefined): string {
  if (!blurb) return '';
  let first = blurb.split(/(?<=[.:;])\s|\s[—–]\s/)[0].replace(/[.:;]$/, '');
  // Still long: up to the first comma, else whole words to about 45 letters.
  if (first.length > 48 && first.indexOf(',') > 12) first = first.slice(0, first.indexOf(','));
  if (first.length > 48) first = `${first.slice(0, 46).replace(/\s+\S*$/, '')}…`;
  return first;
}

/** game: the section's Beat the Shark game, shown under the tools. */
export function ThemeHub({ theme, trivia, game }: { theme: JourneyTheme; trivia: TriviaFact[]; game?: BeatTheSharkGame }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-pitch-900 p-5 sm:p-8 text-chalk-100">
        <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl">
          {theme.title}
          {theme.beta && <BetaChip className="align-middle text-xs sm:text-sm ml-3" />}
        </h1>
        <p className="text-chalk-300 mt-2 max-w-prose text-sm sm:text-base">{theme.intro}</p>
      </div>

      {theme.stages.map((stage) => (
        <section key={stage.key} aria-labelledby={`stage-${stage.key}`} className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id={`stage-${stage.key}`} className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-ink-900">
              {stage.title}
            </h2>
            <Link to={stagePath(theme, stage)} className="shrink-0 text-sm font-semibold text-pitch-800 hover:text-ink-900" aria-label={`${stage.title}: all pages`}>
              All →
            </Link>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {stage.links.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="flex h-full flex-col gap-0.5 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-chalk-300/60 transition hover:ring-amber-500"
                >
                  <strong className="text-sm sm:text-base text-ink-900">{link.label}</strong>
                  {link.blurb && <span className="text-xs sm:text-sm text-ink-500">{shortBlurb(link.blurb)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {trivia.length > 0 && (
        <div className="rounded-2xl bg-pitch-900 p-4 sm:p-6">
          <TriviaCarousel facts={trivia} />
        </div>
      )}

      {game && <GameCard game={game} />}
    </div>
  );
}
