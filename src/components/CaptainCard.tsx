// ============================================================================
// src/components/CaptainCard.tsx
//
// Ask the Shark's captaincy answer as a picture (Chris, 2 Dec 2026: "Basic
// projections plus a distribution of the possibilities, plus the top 2/3
// alternatives"). The figures come straight from the captain_options tool
// (public.fpl_points_distribution: 20,000 simulated gameweeks per player),
// never from the model's words. Each option: fixture, average points, the
// chance he scores the most of the options shown (the bar), the middle 80%
// range, and the chances of 2 or fewer and of 10 or more.
// ============================================================================

export type CaptainOption = {
  player: string;
  fixture: string | null;
  projected_points: number;
  start_chance: number | null;
  chance_goal_or_assist: number | null;
  median: number | null;
  range_10_to_90: [number, number] | null;
  chance_2_or_fewer: number | null;
  chance_10_plus: number | null;
  chance_most_points_of_these: number | null;
  is_current_captain?: boolean;
  is_vice_captain?: boolean;
};

export type CaptainCardData = { kind: 'captain'; gameweek: number; chosen_from: string; options: CaptainOption[] };

const pct = (v: number | null | undefined) => (v == null ? '–' : `${Math.round(v * 100)}%`);

export default function CaptainCard({ card }: { card: CaptainCardData }) {
  const opts = card.options ?? [];
  if (!opts.length) return null;
  const best = Math.max(...opts.map((o) => o.chance_most_points_of_these ?? 0), 0.01);
  return (
    <figure className="m-0 space-y-3" aria-label={`Captain options for gameweek ${card.gameweek}`}>
      <figcaption className="text-xs font-bold text-pitch-800">
        Captain · GW{card.gameweek} · {card.chosen_from === 'your starting XI' ? 'your XI' : 'all players'}
      </figcaption>
      <ul className="space-y-3">
        {opts.map((o, i) => {
          const top = o.chance_most_points_of_these ?? 0;
          return (
            <li key={o.player} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <strong className="text-ink-900">{o.player}</strong>
                  {o.is_current_captain && <span className="ml-1 rounded bg-pitch-900 px-1 text-[10px] font-bold text-chalk-100" title="Your captain now">C</span>}
                  {o.is_vice_captain && <span className="ml-1 rounded bg-chalk-300 px-1 text-[10px] font-bold text-ink-900" title="Your vice-captain now">V</span>}
                  {o.fixture && <span className="text-ink-500"> {o.fixture}</span>}
                </span>
                <span className="shrink-0 tabular-nums">
                  <strong>{o.projected_points.toFixed(1)}</strong> <span className="text-ink-500">pts</span>
                </span>
              </div>
              <div className="h-7 rounded-lg bg-chalk-200" aria-hidden="true">
                <div
                  className={`flex h-7 items-center rounded-lg pl-2 text-xs font-bold text-ink-900 ${i === 0 ? 'bg-amber-500' : 'bg-amber-400/45'}`}
                  style={{ width: `${Math.max(12, (top / best) * 100 * (best > 0.6 ? 1 : best / 0.6))}%` }}
                >
                  {pct(top)}
                </div>
              </div>
              <p className="m-0 text-xs text-ink-500">
                {o.range_10_to_90 ? `Range ${o.range_10_to_90[0]}–${o.range_10_to_90[1]}` : ''}
                {o.chance_2_or_fewer != null && ` · blanks ${pct(o.chance_2_or_fewer)}`}
                {o.chance_10_plus != null && ` · 10+ ${pct(o.chance_10_plus)}`}
                {o.chance_goal_or_assist != null && ` · goal or assist ${pct(o.chance_goal_or_assist)}`}
                {o.start_chance != null && ` · starts ${pct(o.start_chance)}`}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="m-0 text-[11px] text-ink-500">
        Bar: chance he scores the most of these, from 20,000 simulated gameweeks. Range: the middle 80% of outcomes, before the captain&rsquo;s doubling.
        Model estimates.
      </p>
    </figure>
  );
}
