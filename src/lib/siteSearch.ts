// ============================================================================
// src/lib/siteSearch.ts
//
// The search box at the top of the menu (Chris, 2 Dec 2026). Two halves:
//   - pages: the site's own page list (journey.ts menu links and routeMeta
//     titles), searched in the browser, instantly;
//   - clubs, FPL players, NFL teams and players, tennis players: the
//     database function public.site_search (migration 20261202100000).
// ============================================================================

import { supabase } from './supabase';
import { STATIC_ROUTES } from './routeMeta';
import { THEMES, type ThemeKey } from './journey';

export type SearchHit = { kind: string; label: string; sub: string; path: string };

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type PageEntry = { label: string; sub: string; path: string; text: string };

let PAGES: PageEntry[] | null = null;
function pages(): PageEntry[] {
  if (PAGES) return PAGES;
  const byPath = new Map<string, PageEntry>();
  // Menu pages first: their labels are the names people know them by.
  for (const key of Object.keys(THEMES) as ThemeKey[]) {
    const theme = THEMES[key];
    byPath.set(theme.hubPath, { label: theme.title, sub: 'Section', path: theme.hubPath, text: fold(`${theme.title} ${theme.intro}`) });
    for (const stage of theme.stages) {
      for (const link of stage.links) {
        if (link.to.includes('?') || byPath.has(link.to)) continue;
        byPath.set(link.to, { label: link.label, sub: `${theme.title} page`, path: link.to, text: fold(`${link.label} ${link.blurb ?? ''}`) });
      }
    }
  }
  for (const m of STATIC_ROUTES) {
    const title = m.title.split(' — ')[0].split(': ')[0];
    const existing = byPath.get(m.path);
    if (existing) existing.text += ` ${fold(m.title)}`;
    else byPath.set(m.path, { label: title, sub: 'Page', path: m.path, text: fold(`${m.title} ${m.description}`) });
  }
  PAGES = [...byPath.values()].filter((p) => !p.path.startsWith('/admin'));
  return PAGES;
}

/** Pages whose name (best) or description match every word typed. */
export function searchPages(q: string, limit = 4): SearchHit[] {
  const words = fold(q).split(/\s+/).filter((w) => w.length >= 2);
  if (!words.length) return [];
  const scored = pages()
    .map((p) => {
      const label = fold(p.label);
      if (!words.every((w) => p.text.includes(w) || label.includes(w))) return null;
      const score = label === words.join(' ') ? 0 : label.startsWith(words[0]) ? 1 : words.every((w) => label.includes(w)) ? 2 : 3;
      return { p, score };
    })
    .filter((x): x is { p: PageEntry; score: number } => x !== null)
    .sort((a, b) => a.score - b.score || a.p.label.length - b.p.label.length);
  return scored.slice(0, limit).map(({ p }) => ({ kind: 'page', label: p.label, sub: p.sub, path: p.path }));
}

/** Clubs, players and teams from the database. */
export async function searchEntities(q: string, limit = 6): Promise<SearchHit[]> {
  if (q.trim().length < 2) return [];
  const { data, error } = await (supabase as unknown as { rpc: (n: string, a: object) => Promise<{ data: unknown; error: unknown }> })
    .rpc('site_search', { q: q.trim(), p_limit: limit });
  if (error || !Array.isArray(data)) return [];
  return data as SearchHit[];
}
