// ============================================================================
// src/components/SiteSearch.tsx
//
// Search box at the top of the menu (Chris, 2 Dec 2026): pages as you type,
// then clubs, players and teams from the database, and a last row that sends
// what was typed to Ask the Shark. A question ("who should I captain?") puts
// the Ask row first. Arrow keys move through the results, Enter opens one,
// Escape closes them.
// ============================================================================

import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchEntities, searchPages, type SearchHit } from '../lib/siteSearch';
import { askPath, looksLikeQuestion } from '../lib/askApi';

const ASK = 'ask';

export default function SiteSearch({ onDone, autoFocus = false, className = '', variant = 'dark' }: { onDone?: () => void; autoFocus?: boolean; className?: string; variant?: 'dark' | 'light' }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [entities, setEntities] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  // Database results, a moment after typing stops. A late answer for an
  // older query is ignored.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setEntities([]);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      searchEntities(term, 6).then((hits) => {
        if (live) setEntities(hits);
      });
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const term = q.trim();
  const pageHits = term.length >= 2 ? searchPages(term, 4) : [];
  const seen = new Set(pageHits.map((h) => h.path));
  const hits = [...pageHits, ...entities.filter((h) => !seen.has(h.path))].slice(0, 8);
  const askRow: SearchHit | null = term.length >= 4 ? { kind: ASK, label: term, sub: 'Ask the Shark', path: askPath(term) } : null;
  const rows: SearchHit[] = askRow ? (looksLikeQuestion(term) ? [askRow, ...hits] : [...hits, askRow]) : hits;

  function go(hit: SearchHit | undefined) {
    if (!hit) return;
    // Ask the Shark answers straight away when asked from the site itself.
    navigate(hit.path, hit.kind === ASK ? { state: { ask: true } } : undefined);
    setQ('');
    setOpen(false);
    onDone?.();
  }

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(rows[active] ?? rows[0]);
        }}
      >
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, rows.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Search clubs, players, pages"
          aria-label="Search FixtureShark"
          role="combobox"
          aria-expanded={open && rows.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          maxLength={200}
          className={
            variant === 'light'
              ? 'w-full rounded-xl border-0 bg-chalk-200 px-3.5 py-3 text-base text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-pitch-800'
              : 'w-full rounded-lg border-0 bg-pitch-600 px-3 py-1.5 text-sm text-chalk-100 placeholder:text-chalk-300 focus:outline-none focus:ring-2 focus:ring-amber-500'
          }
        />
      </form>
      {open && rows.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-30 max-h-[70vh] overflow-y-auto rounded-xl border border-chalk-300 bg-white py-1 text-sm text-ink-900 shadow-lg min-w-[16rem]"
        >
          {rows.map((h, i) => (
            <li key={`${h.kind}:${h.path}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(h)}
                className={`block w-full text-left px-3 py-1.5 ${i === active ? 'bg-chalk-200' : ''}`}
              >
                {h.kind === ASK ? (
                  <>
                    <span className="font-semibold text-pitch-800">Ask the Shark:</span> <span className="text-ink-900">{h.label}</span>
                  </>
                ) : (
                  <>
                    <span className="font-medium">{h.label}</span>
                    <span className="block text-xs text-ink-500">{h.sub}</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
