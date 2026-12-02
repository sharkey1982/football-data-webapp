// ============================================================================
// src/pages/admin/AdminHomePage.tsx   (/admin)
//
// The admin home (Chris, 2 Dec 2026): Ask the Shark use and spend, what the
// answer cache saved, the questions Ask couldn't fully answer (the to-do list
// for new tools), the most repeated questions, the latest questions, and who
// has signed up: newsletter sign-ups and site accounts, addresses masked in
// the database (private.mask_email). Data: public.admin_home(), is_admin()
// only (20261202223000_ask_cache_admin_home.sql).
// ============================================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useAuthOptional } from '../../lib/auth';
import { getAdminHome, type AdminHome } from '../../lib/askAdminApi';

const when = (t: string) =>
  new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const usd = (n: number | null | undefined) => `$${Number(n ?? 0).toFixed(2)}`;

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-chalk-300/60">
      <div className="text-xs font-semibold text-ink-500">{label}</div>
      <div className="text-2xl font-bold tabular-nums text-ink-900">{value}</div>
      {note && <div className="mt-0.5 text-xs text-ink-500">{note}</div>}
    </div>
  );
}

function Section({ title, link, children }: { title: string; link?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-ink-900">{title}</h2>
        {link && <Link to={link.to} className="shrink-0 text-sm font-semibold text-pitch-800 hover:text-ink-900">{link.label} →</Link>}
      </div>
      {children}
    </section>
  );
}

const box = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-chalk-300/60';

export default function AdminHomePage() {
  useDocumentHead({ title: 'Admin', description: 'Admin home: Ask the Shark and sign-ups.' });
  const isAdmin = useAuthOptional()?.isAdmin ?? false;
  const [data, setData] = useState<AdminHome | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAdmin) getAdminHome().then(setData).catch((e) => setError(e?.message ?? String(e)));
  }, [isAdmin]);

  if (!isAdmin) return <p className="text-ink-700">Admins only. <Link to="/login" className="underline">Sign in</Link></p>;
  if (error) return <p role="alert" className="text-sm text-loss-700">Couldn&rsquo;t load: {error}</p>;
  if (!data) return <p className="text-sm text-ink-700">Loading&hellip;</p>;
  const a = data.ask;
  return (
    <div className="max-w-3xl space-y-7">
      <h1 className="font-display text-3xl font-black tracking-tight text-ink-900">Admin</h1>

      <Section title="Ask the Shark" link={{ to: '/admin/ask-log', label: 'Every question' }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Tile label="Questions today" value={a.today} note={`${a.visitors_today} visitor${a.visitors_today === 1 ? '' : 's'}; ${a.week} in 7 days`} />
          <Tile label="Spend today" value={usd(a.spend_today)} note={`cap ${usd(a.cap_day)}`} />
          <Tile label="Spend this month" value={usd(a.spend_month)} note={`cap ${usd(a.cap_month)}`} />
          <Tile label="Repeats from cache" value={a.from_cache} note={`saved ${usd(a.saved_by_cache)} this month`} />
        </div>
        <p className="text-xs text-ink-500">
          A question asked again within {a.cache_hours ?? 3} hours is answered from the earlier answer: no cost, and it doesn&rsquo;t use up the visitor&rsquo;s questions.
          Questions with an FPL team ID are only reused for that same team.
        </p>
      </Section>

      <Section title="Couldn’t fully answer">
        <p className="text-xs text-ink-500">Last 30 days: refused, partial, failed, or answered without the site&rsquo;s data. Each one is a gap to close.</p>
        {data.needs_work.length ? (
          <ul className={`${box} divide-y divide-chalk-200`} data-testid="needs-work">
            {data.needs_work.map((r) => (
              <li key={r.run_id} className="py-2 first:pt-0 last:pb-0">
                <p className="font-semibold text-ink-900">{r.question}</p>
                <p className="text-xs text-ink-500">{r.how}{r.times > 1 ? ` · asked ${r.times} times` : ''} · {when(r.last_at)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-700">Nothing: every question in the last 30 days was answered from the data.</p>}
      </Section>

      {data.repeated.length > 0 && (
        <Section title="Asked most">
          <ul className={`${box} divide-y divide-chalk-200`}>
            {data.repeated.map((r) => (
              <li key={r.question} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm">
                <span className="text-ink-900">{r.question}</span>
                <span className="shrink-0 tabular-nums text-ink-500">{r.times}× ({r.from_cache} from cache)</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Latest questions" link={{ to: '/admin/ask-log', label: 'All' }}>
        {data.recent.length ? (
          <ul className={`${box} divide-y divide-chalk-200`}>
            {data.recent.map((r) => (
              <li key={r.run_id} className="py-2 first:pt-0 last:pb-0 text-sm">
                <span className="text-ink-900">{r.question}</span>
                <span className="block text-xs text-ink-500">{when(r.at)} · {r.how}{r.cost_usd != null ? ` · $${Number(r.cost_usd).toFixed(3)}` : ''}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-700">No questions yet.</p>}
      </Section>

      <Section title="Email sign-ups" link={{ to: '/admin/email', label: 'Details and sends' }}>
        <p className="text-xs text-ink-500">{data.signups.confirmed} confirmed, {data.signups.pending} waiting to confirm. Addresses are masked.</p>
        {data.signups.rows.length ? (
          <ul className={`${box} divide-y divide-chalk-200`} data-testid="signups">
            {data.signups.rows.map((r, i) => (
              <li key={i} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm">
                <span className="text-ink-900">{r.email}</span>
                <span className="shrink-0 text-xs text-ink-500">{r.status}{r.fpl ? ' · FPL team' : ''} · {when(r.at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-700">No sign-ups yet.</p>}
      </Section>

      <Section title="Site accounts">
        <p className="text-xs text-ink-500">People who have signed in to the site. Addresses are masked.</p>
        <ul className={`${box} divide-y divide-chalk-200`} data-testid="accounts">
          {data.accounts.rows.map((r, i) => (
            <li key={i} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm">
              <span className="text-ink-900">{r.email}</span>
              <span className="shrink-0 text-xs text-ink-500">{r.admin ? 'admin · ' : ''}{when(r.at)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
