// ============================================================================
// src/pages/admin/AskLogPage.tsx   (/admin/ask-log)
//
// What visitors ask Ask the Shark (Chris, 2 Dec 2026). Newest first: the
// question, how it went (answered, partial, refused, error), the answer
// (tap to open), tools used, cost and time. Visitor tags group one visitor's
// questions within a day (the address hash changes each day). Summary tiles
// show use against the caps.
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useAuthOptional } from '../../lib/auth';
import { getAskLog, type AskLog, type AskLogRow } from '../../lib/askAdminApi';

const when = (t: string) =>
  new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

const TYPE_STYLE: Record<string, string> = {
  answered: 'bg-amber-500/25 text-pitch-800',
  partial: 'bg-chalk-200 text-ink-700',
  refused: 'bg-red-100 text-red-800',
  error: 'bg-red-800 text-white',
};

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-chalk-300/60">
      <div className="text-xs font-semibold text-ink-500">{label}</div>
      <div className="text-2xl font-bold tabular-nums text-ink-900">{value}</div>
      {note && <div className="mt-0.5 text-xs text-ink-500">{note}</div>}
    </div>
  );
}

function Row({ r }: { r: AskLogRow }) {
  const kind = r.error ? 'error' : r.answer_type ?? 'answered';
  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-chalk-300/60">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
        <span>{when(r.at)}</span>
        {r.visitor && <span title="Same tag = same visitor that day">visitor {r.visitor}</span>}
        {r.fpl_id && <span>FPL team {r.fpl_id}</span>}
        <span className={`rounded px-1.5 py-0.5 font-bold ${TYPE_STYLE[kind] ?? ''}`}>{kind}</span>
        {r.cached && <span className="rounded bg-chalk-200 px-1.5 py-0.5 font-bold text-ink-700">from cache</span>}
        {r.cost_usd != null && <span className="tabular-nums">${Number(r.cost_usd).toFixed(3)}</span>}
        {r.seconds != null && <span className="tabular-nums">{r.seconds}s</span>}
      </div>
      <p className="mt-1.5 font-semibold text-ink-900">{r.question}</p>
      <details className="mt-1.5">
        <summary className="cursor-pointer text-sm font-semibold text-pitch-800">Answer{r.tools?.length ? ` · used ${r.tools.join(', ')}` : ' · no data tools used'}</summary>
        <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700">{r.error ?? r.answer ?? '–'}</p>
      </details>
    </li>
  );
}

export default function AskLogPage() {
  useDocumentHead({ title: 'Ask the Shark: questions', description: 'Admin: what visitors ask Ask the Shark.' });
  const isAdmin = useAuthOptional()?.isAdmin ?? false;
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AskLog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'refused' | 'answered'>('all');

  const load = useCallback(() => {
    getAskLog(days).then(setData).catch((e) => setError(e?.message ?? String(e)));
  }, [days]);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const rows = useMemo(
    () => (data?.rows ?? []).filter((r) => filter === 'all' || (filter === 'refused' ? r.answer_type === 'refused' || r.error : r.answer_type !== 'refused' && !r.error)),
    [data, filter],
  );

  if (!isAdmin) return <p className="text-ink-700">Admins only. <Link to="/login" className="underline">Sign in</Link></p>;
  const s = data?.summary;
  return (
    <div className="max-w-3xl space-y-5">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-black tracking-tight">Ask the Shark: questions</h1>
        <p className="text-sm text-ink-700">
          Every public question, newest first. Your own test questions are included. <Link to="/ask" className="font-semibold text-pitch-800">Open Ask →</Link>
        </p>
      </header>
      {error && <p className="text-red-800">{error}</p>}
      {s && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Tile label="Today" value={s.today} note={`${s.visitors_today} visitor${s.visitors_today === 1 ? '' : 's'}`} />
          <Tile label="Last 7 days" value={s.week} note={`${s.total} in all`} />
          <Tile label="Spend today" value={`$${Number(s.spend_today).toFixed(2)}`} note={`cap $${s.cap_day} a day`} />
          <Tile label="Spend this month" value={`$${Number(s.spend_month).toFixed(2)}`} note={`cap $${s.cap_month}`} />
          <Tile label="Not answered" value={s.refused} note={`${s.errors} error${s.errors === 1 ? '' : 's'}`} />
          <Tile label="Per visitor" value={`${s.per_visitor} a day`} note={s.enabled ? 'Ask is on' : 'Ask is switched off'} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {(['all', 'answered', 'refused'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)}
            className={`rounded-xl px-3 py-1.5 font-semibold ${filter === f ? 'bg-pitch-900 text-chalk-100' : 'bg-chalk-200 text-ink-700'}`}>
            {f === 'all' ? 'All' : f === 'answered' ? 'Answered' : 'Not answered'}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-ink-700">
          Period
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-lg border border-chalk-300 bg-white px-2 py-1">
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={365}>A year</option>
          </select>
        </label>
      </div>
      {data && (rows.length ? <ul className="space-y-2.5">{rows.map((r) => <Row key={r.run_id} r={r} />)}</ul> : <p className="text-ink-700">No questions in this period.</p>)}
    </div>
  );
}
