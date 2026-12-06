// ============================================================================
// src/pages/admin/AdminHomePage.tsx   (/admin)
//
// The admin home (Chris, 2 Dec 2026): Ask the Shark use and spend, what the
// answer cache saved, the questions Ask couldn't fully answer (the to-do list
// for new tools), the most repeated questions, the latest questions, and who
// has signed up: newsletter sign-ups and site accounts, addresses masked in
// the database (private.mask_email). Data: public.admin_home(), is_admin()
// only (20261202223000_ask_cache_admin_home.sql).
//
// Tabs (Chris, 6 Dec 2026): Ask questions, Email sign-ups, FPL IDs (lookup
// counts, public.admin_fpl_lookups), Accounts, Other tools (every admin page).
// The tab is in the address (?tab=), so a refresh or a link keeps it.
// ============================================================================

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useAuthOptional } from '../../lib/auth';
import { getAdminHome, getFplLookups, type AdminHome, type FplLookups } from '../../lib/askAdminApi';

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

const TABS = [
  { key: 'ask', label: 'Ask questions' },
  { key: 'signups', label: 'Email sign-ups' },
  { key: 'fpl', label: 'FPL IDs' },
  { key: 'accounts', label: 'Accounts' },
  { key: 'tools', label: 'Other tools' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

// Every other admin page, so this is the one place to start from.
const TOOLS: { to: string; label: string; note: string }[] = [
  { to: '/admin/ask-log', label: 'Ask the Shark: every question', note: 'Each question with its answer, tools and cost' },
  { to: '/admin/email', label: 'Email sign-ups and sends', note: 'Subscriber details and email sends' },
  { to: '/admin/traffic', label: 'Site traffic', note: 'Google Analytics by day, page and source' },
  { to: '/admin/ai-lab', label: 'AI Lab', note: 'Question bank, runs and coverage' },
  { to: '/admin/model', label: 'Model versions and changes', note: 'What changed in the models and when' },
  { to: '/admin/team-sheets', label: 'Team sheets v model', note: 'Starters predicted v actual' },
  { to: '/admin/lineup-compare', label: 'Line-ups v FFS', note: 'Our line-ups against Fantasy Football Scout' },
  { to: '/admin/team-ratings', label: 'Team strength', note: 'Ratings and adjustments' },
  { to: '/admin/gameweek', label: 'Gameweek posts', note: 'Previews and reviews' },
  { to: '/admin/social', label: 'Social publishing', note: 'Posts for X and Reddit' },
  { to: '/admin/last-man-standing', label: 'Last Man Standing', note: 'Pick optimiser' },
  { to: '/admin/fanteam', label: 'FanTeam', note: 'FanTeam tools' },
];

const TOOL_NAMES: Record<string, string> = { team: 'FPL home, Rate My Team, Squad Check', live: 'FPL Live', ask: 'Ask the Shark' };

function FplTab() {
  const [d, setD] = useState<FplLookups | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getFplLookups(30).then(setD).catch((e) => setError(e?.message ?? String(e)));
  }, []);
  if (error) return <p role="alert" className="text-sm text-loss-700">Couldn&rsquo;t load: {error}</p>;
  if (!d) return <p className="text-sm text-ink-700">Loading&hellip;</p>;
  const tools = Object.keys(TOOL_NAMES);
  return (
    <Section title="FPL team IDs looked up">
      <p className="text-xs text-ink-500">
        How often a team was looked up by its FPL ID, and how many different teams, each day. Only the counts are kept: the IDs are never stored, and your own team isn&rsquo;t counted.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {tools.map((t) => (
          <Tile key={t} label={TOOL_NAMES[t]} value={d.totals[t]?.lookups ?? 0} note="lookups since counting began (1 Dec)" />
        ))}
      </div>
      {d.days.length ? (
        <div className={`${box} overflow-x-auto p-0`}>
          <table className="w-full text-sm" data-testid="fpl-lookups">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-ink-500">
                <th className="px-3 py-2">Day</th><th className="px-3 py-2">Where</th><th className="px-3 py-2 text-right">Lookups</th><th className="px-3 py-2 text-right">Teams</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk-200">
              {d.days.map((r) => (
                <tr key={`${r.day}-${r.tool}`}>
                  <td className="px-3 py-1.5 whitespace-nowrap">{new Date(r.day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  <td className="px-3 py-1.5">{TOOL_NAMES[r.tool] ?? r.tool}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{r.lookups}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{r.teams}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-ink-700">No lookups in the last 30 days.</p>}
    </Section>
  );
}

export default function AdminHomePage() {
  useDocumentHead({ title: 'Admin', description: 'Admin home: Ask questions, sign-ups, FPL IDs and accounts.' });
  const isAdmin = useAuthOptional()?.isAdmin ?? false;
  const [params, setParams] = useSearchParams();
  const tab: TabKey = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'ask') as TabKey;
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
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-3xl font-black tracking-tight text-ink-900">Admin</h1>
      <div role="tablist" aria-label="Admin sections" className="-mx-1 flex gap-1 overflow-x-auto border-b border-chalk-300 px-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`admin-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`admin-panel-${t.key}`}
            onClick={() => setParams(t.key === 'ask' ? {} : { tab: t.key }, { replace: true })}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.key ? 'border-pitch-800 text-pitch-800' : 'border-transparent text-ink-500 hover:text-ink-900'}`}
          >
            {t.label}
            {t.key === 'ask' && a.today > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[11px] text-pitch-900">{a.today}</span>}
            {t.key === 'signups' && <span className="ml-1.5 text-ink-500">{data.signups.confirmed}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`admin-panel-${tab}`} aria-labelledby={`admin-tab-${tab}`} className="space-y-7">
        {tab === 'ask' && (
          <>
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

          </>
        )}
        {tab === 'signups' && (
          <>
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

          </>
        )}
        {tab === 'fpl' && <FplTab />}
        {tab === 'accounts' && (
          <>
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
          </>
        )}
        {tab === 'tools' && (
          <ul className={`${box} divide-y divide-chalk-200`}>
            {TOOLS.map((t) => (
              <li key={t.to} className="py-2 first:pt-0 last:pb-0">
                <Link to={t.to} className="font-semibold text-pitch-800 hover:text-ink-900">{t.label} &rarr;</Link>
                <span className="block text-xs text-ink-500">{t.note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
