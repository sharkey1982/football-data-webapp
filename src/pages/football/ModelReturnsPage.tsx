// ============================================================================
// src/pages/football/ModelReturnsPage.tsx
//
// What the model's predictions would have returned as bets.
//
// Kept apart from Model Accuracy deliberately: accuracy is a property of the
// predictions, returns are a property of the predictions AND four choices a
// bettor makes. Those choices are controls here rather than assumptions
// buried in a query, because each one moves the answer.
//
// The page refuses to imply a verdict on a small sample. Roughly 100 bets
// against a 5% margin is noise, and saying so is the honest reading.
// ============================================================================

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { friendlyError } from '../../lib/errorMessage';
import { getSeasons } from '../../lib/referenceApi';
import { getCurrentSeasonId } from '../../lib/currentSeason';
import BetList from '../../components/betting/BetList';
import {
  getBettingBets,
  getBettingReturns,
  totalReturns,
  sampleIsThin,
  type BettingMarket,
  divisionReturns,
  type BettingBet,
  type BettingReturnRow,
  type PromotedFilter,
} from '../../lib/bettingApi';
import PageTabs, { MODEL_TABS } from '../../components/PageTabs';

const EDGES = [0.02, 0.05, 0.1];

// 2023/24-2025/26 predictions are retro-fitted: today's model code, fitted
// week by week on only the results available before each match
// (match_predictions). Seasons offered: 2023/24 up to the current season,
// newest first, read from the database so a new season appears by itself
// (docs/season-rollover.md).
const FIRST_SEASON_START_YEAR = 2023;
const RETROFIT_SEASONS = new Set([10, 11, 12]);

const DIVISIONS = [
  { value: 'all', label: 'All' },
  { value: '1', label: 'PL' },
  { value: '2', label: 'Champ' },
  { value: '3', label: 'L1' },
  { value: '4', label: 'L2' },
];

const PROMOTED = [
  { value: 'all', label: 'Include' },
  { value: 'exclude', label: 'Exclude' },
  { value: 'only', label: 'Only' },
];

function Toggle({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-ink-500 mb-1">{label}</div>
      <div className="inline-flex rounded-lg border border-chalk-300 overflow-hidden text-sm">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={['px-3 py-1', o.value === value ? 'bg-pitch-700 text-chalk-100' : 'bg-white text-ink-700'].join(' ')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ModelReturnsPage() {
  const [edge, setEdge] = useState(0.05);
  const [market, setMarket] = useState<BettingMarket>('1x2');
  const [closing, setClosing] = useState(true);
  const [bestPrice, setBestPrice] = useState(true);
  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [seasonOptions, setSeasonOptions] = useState<{ value: string; label: string }[]>([]);
  const [division, setDivision] = useState('all');
  const [promoted, setPromoted] = useState<PromotedFilter>('all');
  const [rows, setRows] = useState<BettingReturnRow[] | null>(null);
  const [bets, setBets] = useState<BettingBet[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useDocumentHead({
    title: 'Model returns',
    description:
      "What FixtureShark's predictions would have returned as bets, against real bookmaker prices, at whatever edge you ask for.",
  });

  useEffect(() => {
    let live = true;
    Promise.all([getSeasons(), getCurrentSeasonId()])
      .then(([seasons, cur]) => {
        if (!live) return;
        const curStart = (seasons ?? []).find((s) => s.season_id === cur)?.start_year ?? Infinity;
        setSeasonOptions(
          (seasons ?? [])
            .filter((s) => s.start_year >= FIRST_SEASON_START_YEAR && s.start_year <= curStart)
            .map((s) => ({ value: String(s.season_id), label: `${s.start_year}/${String(s.end_year).slice(2)}` }))
        );
        setSeasonId(cur);
      })
      .catch((e) => live && setError(friendlyError(e, 'Could not load the seasons')));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (seasonId === null) return;
    let live = true;
    setRows(null);
    setBets(null);
    setError(null);
    const opts = { edge, market, closing, bestPrice, seasonId, promoted };
    // Selection table for the chosen division; bets for every division, which
    // feed the division summary and (filtered here) the bet list.
    Promise.all([
      getBettingReturns({ ...opts, leagueId: division === 'all' ? null : Number(division) }),
      getBettingBets({ ...opts, leagueId: null }),
    ])
      .then(([r, b]) => {
        if (!live) return;
        setRows(r);
        setBets(b);
      })
      .catch((e) => live && setError(friendlyError(e, 'Could not work out the returns')));
    return () => {
      live = false;
    };
  }, [edge, market, closing, bestPrice, seasonId, division, promoted]);

  const totals = useMemo(() => (rows ? totalReturns(rows) : null), [rows]);
  const byDivision = useMemo(() => (bets ? divisionReturns(bets) : []), [bets]);
  const shownBets = useMemo(
    () => (bets && division !== 'all' ? bets.filter((b) => b.leagueId === Number(division)) : bets),
    [bets, division],
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl text-ink-900">Model returns</h1>
        <p className="text-sm text-ink-500 mt-1">
          What the predictions would have returned as bets, against real bookmaker prices. A bet is placed when the model&rsquo;s probability
          beats the price&rsquo;s implied probability by the edge you choose &mdash; compared against the raw price, so the bookmaker&rsquo;s
          margin counts against the model, as it would against you. Flat stakes of &pound;10.
        </p>
      </header>
      <PageTabs tabs={MODEL_TABS} label="Model track record" />

      <div className="flex flex-wrap gap-4">
        <Toggle
          label="Season"
          value={String(seasonId)}
          onChange={(v) => {
            setSeasonId(Number(v));
            setDivision('all');
          }}
          options={seasonOptions}
        />
        <Toggle label="Division" value={division} onChange={setDivision} options={DIVISIONS} />
        <Toggle label="Promoted teams" value={promoted} onChange={(v) => setPromoted(v as PromotedFilter)} options={PROMOTED} />
        <Toggle
          label="Edge"
          value={String(edge)}
          onChange={(v) => setEdge(Number(v))}
          options={EDGES.map((e) => ({ value: String(e), label: `${(e * 100).toFixed(0)}%` }))}
        />
        <Toggle
          label="Market"
          value={market}
          onChange={(v) => setMarket(v as BettingMarket)}
          options={[
            { value: '1x2', label: 'Home / draw / away' },
            { value: 'ou25', label: 'Over/under 2.5' },
          ]}
        />
        <Toggle
          label="Price"
          value={bestPrice ? 'best' : 'median'}
          onChange={(v) => setBestPrice(v === 'best')}
          options={[
            { value: 'best', label: 'Best of the books' },
            { value: 'median', label: 'Market average' },
          ]}
        />
        <Toggle
          label="Taken"
          value={closing ? 'closing' : 'early'}
          onChange={(v) => setClosing(v === 'closing')}
          options={[
            { value: 'closing', label: 'At the close' },
            { value: 'early', label: 'Earliest price' },
          ]}
        />
      </div>

      {seasonId !== null && RETROFIT_SEASONS.has(seasonId) && (
        <p className="text-xs text-ink-500">
          Retro-fitted: each match is predicted by a fit made from results before it, using today&rsquo;s model.
        </p>
      )}

      {error && <p className="text-sm text-loss-700">{error}</p>}
      {rows === null && !error && <p className="text-sm text-ink-500">Working it out&hellip;</p>}

      {rows !== null && rows.length === 0 && (
        <p className="text-sm text-ink-500">No bet clears that edge. Try a lower one.</p>
      )}

      {rows !== null && totals !== null && rows.length > 0 && (
        <>
          <section className="grid gap-3 sm:grid-cols-4">
            <div className="border border-chalk-300 rounded-lg bg-white p-3">
              <div className="text-xs text-ink-500">Bets</div>
              <div className="font-display text-2xl text-ink-900">{totals.bets}</div>
            </div>
            <div className="border border-chalk-300 rounded-lg bg-white p-3">
              <div className="text-xs text-ink-500">Staked</div>
              <div className="font-display text-2xl text-ink-900">&pound;{totals.staked.toFixed(0)}</div>
            </div>
            <div className="border border-chalk-300 rounded-lg bg-white p-3">
              <div className="text-xs text-ink-500">Profit</div>
              <div className={`font-display text-2xl ${totals.profit >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                {totals.profit >= 0 ? '+' : '\u2212'}&pound;{Math.abs(totals.profit).toFixed(2)}
              </div>
            </div>
            <div className="border border-chalk-300 rounded-lg bg-white p-3">
              <div className="text-xs text-ink-500">Return on stakes</div>
              <div className={`font-display text-2xl ${(totals.roiPct ?? 0) >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                {(totals.roiPct ?? 0) >= 0 ? '+' : '\u2212'}
                {Math.abs(totals.roiPct ?? 0).toFixed(1)}%
              </div>
            </div>
          </section>

          {sampleIsThin(totals.bets) && (
            <div className="border border-amber-400 bg-chalk-100 rounded-lg p-3 text-sm text-ink-700">
              <b>Too few bets to mean anything.</b> {totals.bets} bets against a bookmaker&rsquo;s margin is noise, not evidence &mdash; the
              swing between these settings is luck at this size.
            </div>
          )}

          <section className="border border-chalk-300 rounded-lg bg-white overflow-hidden">
            <table className="w-full text-sm" aria-label="Returns by selection">
              <thead className="bg-chalk-100 text-ink-700">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Selection</th>
                  <th className="text-right px-3 py-2 font-medium">Bets</th>
                  <th className="text-right px-3 py-2 font-medium">Won</th>
                  <th className="text-right px-3 py-2 font-medium hidden sm:table-cell">Avg odds</th>
                  <th className="text-right px-3 py-2 font-medium hidden sm:table-cell">Avg edge</th>
                  <th className="text-right px-3 py-2 font-medium">Profit</th>
                  <th className="text-right px-3 py-2 font-medium">ROI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.selection} className="border-t border-chalk-200">
                    <td className="px-3 py-2 text-ink-900">{r.selection}</td>
                    <td className="px-3 py-2 text-right font-mono">{r.bets}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-500">
                      {r.wins} ({r.hit_rate_pct.toFixed(0)}%)
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink-500 hidden sm:table-cell">{r.avg_odds.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-500 hidden sm:table-cell">{r.avg_edge_pct.toFixed(1)}%</td>
                    <td className={`px-3 py-2 text-right font-mono ${r.profit >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                      {r.profit >= 0 ? '+' : '\u2212'}&pound;{Math.abs(r.profit).toFixed(2)}
                    </td>
                    <td className={`px-3 py-2 text-right font-mono ${r.roi_pct >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                      {r.roi_pct >= 0 ? '+' : '\u2212'}
                      {Math.abs(r.roi_pct).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {division === 'all' && byDivision.length > 0 && (
            <section className="border border-chalk-300 rounded-lg bg-white overflow-hidden">
              <table className="w-full text-sm" aria-label="Returns by division">
                <thead className="bg-chalk-100 text-ink-700">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Division</th>
                    <th className="text-right px-3 py-2 font-medium">Bets</th>
                    <th className="text-right px-3 py-2 font-medium">Won</th>
                    <th className="text-right px-3 py-2 font-medium">Profit</th>
                    <th className="text-right px-3 py-2 font-medium">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {byDivision.map((d) => (
                    <tr key={d.leagueId} className="border-t border-chalk-200">
                      <td className="px-3 py-2 text-ink-900">
                        <button type="button" className="text-left underline decoration-chalk-300" onClick={() => setDivision(String(d.leagueId))}>
                          {d.leagueName}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{d.bets}</td>
                      <td className="px-3 py-2 text-right font-mono text-ink-500">
                        {d.wins} ({(d.hitRatePct ?? 0).toFixed(0)}%)
                      </td>
                      <td className={`px-3 py-2 text-right font-mono ${d.profit >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                        {d.profit >= 0 ? '+' : '\u2212'}&pound;{Math.abs(d.profit).toFixed(2)}
                      </td>
                      <td className={`px-3 py-2 text-right font-mono ${(d.roiPct ?? 0) >= 0 ? 'text-pitch-800' : 'text-loss-700'}`}>
                        {(d.roiPct ?? 0) >= 0 ? '+' : '\u2212'}
                        {Math.abs(d.roiPct ?? 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {shownBets !== null && shownBets.length > 0 && (
            <>
              <h2 className="font-display text-lg text-ink-900">Bets</h2>
              <BetList bets={shownBets} />
            </>
          )}

          <p className="text-xs text-ink-500">
            <span className="text-amber-700" aria-hidden="true">&uarr;</span> marks a team promoted into its division that season;
            the promoted filter includes, drops or keeps only bets on matches involving one. Before 2026/27, only the Premier
            League has been retro-fitted. Prices are from Bet365, Bet&amp;Win and Pinnacle (not every match), plus football-data.co.uk&rsquo;s market best and
            market average across many more bookmakers. &ldquo;Best of the books&rdquo; takes the highest price on file;
            &ldquo;market average&rdquo; is closer to holding one account. Beating the closing price is the usual test of a real
            edge. For how accurate the forecasts are, whether or not they&rsquo;d have made money, see the{' '}
            <Link to="/football/model-scorecard" className="underline">model scorecard</Link>. See also{' '}
            <Link className="underline" to="/football/model-accuracy">
              Model Accuracy
            </Link>
            , which measures the predictions themselves.
          </p>
        </>
      )}
    </div>
  );
}
