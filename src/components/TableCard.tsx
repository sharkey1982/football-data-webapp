// ============================================================================
// src/components/TableCard.tsx
//
// Ask the Shark's answers built on a list, as a table (Chris, 3 Dec 2026: "Is
// it providing any visuals as well as text?"): projections, league tables,
// results, fixtures, and any page's data read through get_site_data. The rows
// come from the tool result (ai-lab-run tableCard), never from the model's
// words. When the list is ranked by a figure, a bar shows each row's share
// of the top value.
// ============================================================================

export type TableCardData = {
  kind: 'table';
  title: string;
  columns: string[];
  metric?: string | null;
  rows: (string | number | boolean | null)[][];
  more?: number;
};

const LABELS: Record<string, string> = {
  expected_points: 'Proj. pts', total_points: 'Points', selected_by_percent: 'Owned %', price: '£m',
  goal_difference: 'GD', played: 'P', position: 'Pos', win_pct: 'Win %', kickoff_date: 'Date',
  kickoff_time_uk: 'UK time', home_team: 'Home', away_team: 'Away', home_goals: '', away_goals: '',
  match_date: 'Date', avg_fdr: 'FDR', avg_dc_goals_for: 'xG for', avg_dc_goals_against: 'xG against',
  total_price: '£m', total_expected_points: 'Proj. pts', projected_next_gw: 'Proj. pts',
  start_probability: 'Start %', expected_minutes: 'Mins', points_per_million: 'Pts per £m',
  web_name: 'Player', team_name: 'Team', position_label: 'Pos', proj_ppr: 'PPR proj.', pts_ppr: 'PPR pts',
};

export function columnLabel(c: string): string {
  if (c in LABELS) return LABELS[c];
  const s = c.replace(/^p_/, '').replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function show(v: string | number | boolean | null, column: string): string {
  if (v == null) return '–';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number' && /probability|_pct$|share/.test(column) && v <= 1) return `${Math.round(v * 100)}%`;
  return String(v);
}

export default function TableCard({ card }: { card: TableCardData }) {
  if (!card.rows?.length || !card.columns?.length) return null;
  const mi = card.metric ? card.columns.indexOf(card.metric) : -1;
  const top = mi >= 0 ? Math.max(...card.rows.map((r) => (typeof r[mi] === 'number' ? (r[mi] as number) : 0))) : 0;
  return (
    <figure className="m-0 space-y-2" aria-label={card.title}>
      <figcaption className="text-xs font-bold text-pitch-800">{card.title}</figcaption>
      <div className="overflow-x-auto rounded-xl bg-chalk-100">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-ink-500">
              {card.columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-bold">{columnLabel(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-chalk-200">
            {card.rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j} className={`px-3 py-1.5 ${typeof v === 'number' ? 'tabular-nums' : ''} ${j === 0 ? 'font-semibold text-ink-900' : 'text-ink-700'}`}>
                    {j === mi && top > 0 && typeof v === 'number' ? (
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums">{show(v, card.columns[j])}</span>
                        <span aria-hidden className="h-1.5 rounded-full bg-amber-500" style={{ width: `${Math.max(4, Math.round((v / top) * 64))}px` }} />
                      </span>
                    ) : (
                      show(v, card.columns[j])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!card.more && <p className="text-xs text-ink-500">and {card.more} more on the page below</p>}
    </figure>
  );
}
