// ============================================================================
// src/pages/AskPage.tsx   (/ask)
//
// Ask the Shark, open to everyone (Chris, 2 Dec 2026: "I think we should
// create the ask bot here too - it's a good differentiator"). A question box
// over FixtureShark's data: answers come only from the site's own tools
// (fixtures, results, tables, FPL data and projections, your FPL team, club
// accounts, TV), with the sources they used and follow-up questions.
//
// A question arriving from the site itself (the search box, an ask box, a
// follow-up) is asked straight away; one in a link from elsewhere is only
// filled in, so a crawler or a shared link never spends a question.
// Limits (server side): 5 questions per visitor a day, and daily and monthly
// spend caps (public.ask_public_admit).
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDocumentHead } from '../hooks/useDocumentHead';
import { AskLimitError, answerSources, askShark, type AskResult } from '../lib/askApi';
import { readStoredFplId, storeFplId } from '../lib/fplIdStore';

const EXAMPLES = [
  'Who should I captain this gameweek?',
  'Which teams have the easiest fixtures over the next five gameweeks?',
  'Best pair of midfielders for £15m next gameweek?',
  'Who is the weakest player in my team, and who should replace him?',
  'When is Arsenal v Chelsea on TV?',
];

const TYPE_NOTE: Record<string, string> = {
  partial: 'Partly answered: some of what you asked isn’t in FixtureShark’s data.',
  refused: 'Not answered.',
};

type Turn = { question: string; result?: AskResult; error?: string; limited?: boolean };

export default function AskPage() {
  useDocumentHead({
    title: 'Ask the Shark: football and FPL questions answered from the data',
    description:
      'Ask about fixtures, results, tables, FPL players, projections and your own FPL team. Answers come from FixtureShark’s data, with the sources.',
    path: '/ask',
  });

  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [fplId, setFplId] = useState(readStoredFplId());
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const asked = useRef<string | null>(null);

  async function ask(text: string) {
    const question = text.trim();
    if (question.length < 4 || busy) return;
    setBusy(true);
    setQ(question);
    if (fplId) storeFplId(fplId);
    try {
      const result = await askShark(question, fplId);
      setTurns((t) => [{ question, result }, ...t]);
      if (result.remaining != null) setRemaining(result.remaining);
    } catch (e) {
      const limited = e instanceof AskLimitError;
      if (limited && (e as AskLimitError).reason === 'visitor_cap') setRemaining(0);
      setTurns((t) => [{ question, error: e instanceof Error ? e.message : 'Something went wrong.', limited }, ...t]);
    } finally {
      setBusy(false);
    }
  }

  // A question from the site itself is asked straight away (once per visit).
  const fromSite = (location.state as { ask?: boolean } | null)?.ask === true;
  const urlQ = params.get('q') ?? '';
  useEffect(() => {
    if (urlQ) setQ(urlQ);
    if (fromSite && urlQ && asked.current !== location.key) {
      asked.current = location.key;
      // Clear the flag so a reload doesn't ask again.
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
      void ask(urlQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  function submit(text: string) {
    setParams({ q: text.trim() }, { replace: true });
    void ask(text);
  }

  const out = remaining === 0;

  return (
    <div className="max-w-3xl space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-amber-700">FixtureShark · AI preview</p>
        <h1 className="font-display text-3xl font-semibold uppercase tracking-wide text-ink-900">Ask the Shark</h1>
        <p className="text-ink-700">
          Questions about fixtures, results, tables, FPL players and projections, your own FPL team, club accounts and TV, answered from
          FixtureShark’s data with the sources. It doesn’t cover the NFL, tennis or international football yet, and it doesn’t give betting tips.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(q);
        }}
        className="space-y-3 rounded-lg border border-pitch-700 bg-pitch-900 p-4 text-chalk-100"
      >
        <label htmlFor="ask-q" className="sr-only">
          Your question
        </label>
        <div className="flex gap-2">
          <input
            id="ask-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. Who should I captain?"
            maxLength={600}
            disabled={busy}
            className="min-w-0 flex-1 rounded border border-pitch-700 bg-white px-3 py-2 text-base text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            disabled={busy || q.trim().length < 4 || out}
            className="rounded bg-amber-500 px-4 font-semibold text-ink-900 hover:bg-amber-400 disabled:opacity-50"
          >
            {busy ? 'Thinking…' : 'Ask'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="ask-fpl" className="text-chalk-200">
            Your FPL team ID (optional, for questions about your team)
          </label>
          <input
            id="ask-fpl"
            inputMode="numeric"
            value={fplId}
            onChange={(e) => setFplId(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="e.g. 1234567"
            className="w-32 rounded border border-pitch-700 bg-white px-2 py-1 text-ink-900"
          />
          <Link to="/fpl/rate-my-team" className="text-amber-400 underline underline-offset-2">
            Where to find it
          </Link>
        </div>
        {remaining != null && (
          <p className="text-xs text-chalk-300" aria-live="polite">
            {remaining === 0 ? 'No questions left today: Ask the Shark resets at midnight UK time.' : `${remaining} question${remaining === 1 ? '' : 's'} left today.`}
          </p>
        )}
      </form>

      {busy && (
        <p className="text-sm text-ink-700" aria-live="polite">
          Looking through the data… this usually takes 15 to 30 seconds.
        </p>
      )}

      {turns.length === 0 && !busy && (
        <section aria-label="Example questions" className="space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-widest text-ink-500">Try</h2>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => submit(ex)} className="rounded-full border border-chalk-300 bg-white px-3 py-1 text-left text-sm hover:bg-chalk-200">
                {ex}
              </button>
            ))}
          </div>
        </section>
      )}

      {turns.map((t, i) => (
        <article key={`${turns.length - i}`} className="space-y-3 rounded-lg border border-chalk-300 bg-white p-4" aria-label={`Answer to: ${t.question}`}>
          <p className="font-medium text-ink-900">{t.question}</p>
          {t.error ? (
            <p className={`text-sm ${t.limited ? 'text-ink-700' : 'text-red-800'}`}>{t.error}</p>
          ) : t.result?.error ? (
            <p className="text-sm text-red-800">{t.result.error}</p>
          ) : (
            t.result && (
              <>
                {t.result.answer_type && TYPE_NOTE[t.result.answer_type] && t.result.answer_type !== 'refused' && (
                  <p className="rounded border border-chalk-300 bg-chalk-100 px-2 py-1 text-sm text-ink-700">{TYPE_NOTE[t.result.answer_type]}</p>
                )}
                <div className="border-l-4 border-pitch-700 pl-3">
                  <p className="whitespace-pre-wrap text-base text-ink-900">{t.result.answer ?? '–'}</p>
                </div>
                {answerSources(t.result.tools).length > 0 && (
                  <p className="text-xs text-ink-500">
                    From:{' '}
                    {answerSources(t.result.tools).map((s, j) => (
                      <span key={s.label}>
                        {j > 0 && ' · '}
                        {s.to ? (
                          <Link to={s.to} className="underline underline-offset-2 hover:text-ink-900">
                            {s.label}
                          </Link>
                        ) : (
                          s.label
                        )}
                        {s.kind === 'model' && ' (model estimate)'}
                      </span>
                    ))}
                  </p>
                )}
                {t.result.follow_ups.length > 0 && i === 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {t.result.follow_ups.map((f) => (
                      <button
                        key={f}
                        type="button"
                        disabled={busy || out}
                        onClick={() => submit(f)}
                        className="rounded-full border border-pitch-700 px-3 py-1 text-left text-sm text-pitch-800 hover:bg-chalk-200 disabled:opacity-50"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )
          )}
        </article>
      ))}

      <p className="text-xs text-ink-500">
        AI answers from FixtureShark’s data. They can be wrong: check anything important on the linked pages. Projections are model estimates,
        not FPL data. Questions and answers are kept so we can improve the answers; don’t include personal details. Five questions per visitor a
        day. <Link to="/privacy" className="underline underline-offset-2">Privacy</Link>
      </p>
    </div>
  );
}
