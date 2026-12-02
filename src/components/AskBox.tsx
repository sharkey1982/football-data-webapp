// ============================================================================
// src/components/AskBox.tsx
//
// A question box that opens Ask the Shark with the question asked (Chris,
// 2 Dec 2026, as on Insurance Shark). Used on the home page, the FPL hub and
// Rate My Team.
// ============================================================================

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { askPath } from '../lib/askApi';

export default function AskBox({
  placeholder = 'e.g. Who should I captain?',
  suggestions = [],
  className = '',
}: {
  placeholder?: string;
  suggestions?: string[];
  className?: string;
}) {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const go = (text?: string) => {
    const t = (text ?? q).trim();
    if (t.length >= 4) navigate(askPath(t), { state: { ask: true } });
  };
  return (
    <section aria-label="Ask the Shark" className={`rounded-2xl bg-pitch-900 p-4 text-chalk-100 ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <label htmlFor="askbox-q" className="block font-display text-lg font-extrabold mb-2">
          Ask the Shark <span className="font-sans text-xs font-normal text-chalk-300">AI preview</span>
        </label>
        <div className="flex gap-2">
          <input
            id="askbox-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={placeholder}
            maxLength={600}
            className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3.5 py-3 text-base text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            disabled={q.trim().length < 4}
            className="rounded-xl bg-amber-500 px-5 font-bold text-ink-900 hover:bg-amber-400 disabled:opacity-50"
          >
            Ask
          </button>
        </div>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => go(s)}
              className="rounded-xl bg-pitch-600 px-3 py-1.5 text-left text-xs font-medium text-chalk-100 hover:bg-pitch-700"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
