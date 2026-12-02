// ============================================================================
// src/components/TeamCard.tsx
//
// Ask the Shark's "best XI" answer as a picture (2 Dec 2026, after a visitor
// asked for "el 11 que pondrías de titular" and was turned down). Figures
// come from the best_fpl_xi tool (simulated averages; your 15, or everyone
// regardless of price) or optimal_fpl_squad (the site's Optimiser within a
// budget), never from the model's words. Rows by position, the captain
// marked, the total, and the bench.
// ============================================================================

export type TeamCardPlayer = {
  player: string; team?: string | null; pos: string | null; price?: number | null;
  points: number | null; fixture?: string | null; range_10_to_90?: [number, number] | null;
};
export type TeamCardData = {
  kind: 'xi'; gameweek: number; chosen_from: string; formation: string; captain: string | null;
  xi: TeamCardPlayer[]; bench?: TeamCardPlayer[] | null; total_points: number | null;
  cost?: number | null; budget?: number | null;
};

const ORDER = ['GK', 'DEF', 'MID', 'FWD'];

export default function TeamCard({ card }: { card: TeamCardData }) {
  const xi = card.xi ?? [];
  if (!xi.length) return null;
  return (
    <figure className="m-0 space-y-3" aria-label={`Starting XI for gameweek ${card.gameweek}`}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-pitch-800">
          Best XI · GW{card.gameweek} · {card.formation} · {card.chosen_from}
        </span>
        {card.total_points != null && (
          <span className="text-sm tabular-nums"><strong>{card.total_points.toFixed(1)}</strong> <span className="text-ink-500">pts</span></span>
        )}
      </figcaption>
      {ORDER.map((pos) => {
        const rows = xi.filter((p) => p.pos === pos);
        if (!rows.length) return null;
        return (
          <div key={pos} className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">{pos}</div>
            <ul className="divide-y divide-chalk-200 rounded-xl bg-chalk-100">
              {rows.map((p) => (
                <li key={p.player} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <strong className="text-ink-900">{p.player}</strong>
                    {card.captain === p.player && <span className="ml-1 rounded bg-amber-500 px-1 text-[10px] font-bold text-ink-900" title="Captain">C</span>}
                    {p.fixture && <span className="text-ink-500"> {p.fixture}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {p.points != null ? p.points.toFixed(1) : '–'}
                    {p.price != null && <span className="ml-2 text-ink-500">£{p.price.toFixed(1)}m</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {card.bench && card.bench.length > 0 && (
        <p className="m-0 text-xs text-ink-500">
          Bench: {card.bench.map((p) => `${p.player}${p.points != null ? ` ${p.points.toFixed(1)}` : ''}`).join(' · ')}
        </p>
      )}
      <p className="m-0 text-[11px] text-ink-500">
        {card.cost != null && card.budget != null ? `Squad £${card.cost.toFixed(1)}m of £${card.budget.toFixed(1)}m. ` : ''}
        Projected points before the captain&rsquo;s doubling. Model estimates.
      </p>
    </figure>
  );
}
