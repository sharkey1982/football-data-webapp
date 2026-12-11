// Tabs that are separate pages (11 Dec 2026 site tidy): pages that belong
// together -- a player's season and career, the three model track-record
// views -- share one tab bar, so they read as one page with one menu entry
// while each keeps its own address.
import { Link, useLocation } from 'react-router-dom';

export type PageTab = { to: string; label: string };

export default function PageTabs({ tabs, label }: { tabs: PageTab[]; label: string }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label={label} className="flex gap-1 border-b border-chalk-300 overflow-x-auto">
      {tabs.map((t) => {
        const on = pathname === t.to.split('?')[0];
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={on ? 'page' : undefined}
            className={`px-3 py-1.5 text-sm font-medium whitespace-nowrap border-b-2 ${on ? 'border-pitch-800 text-ink-900' : 'border-transparent text-ink-500 hover:text-ink-900'}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const MODEL_TABS: PageTab[] = [
  { to: '/football/model-accuracy', label: 'Accuracy' },
  { to: '/football/model-scorecard', label: 'Against the market' },
  { to: '/football/model-returns', label: 'Returns' },
];

export const playerTabs = (seasonSlug: string, recordSlug: string): PageTab[] => [
  { to: `/fpl/players/${seasonSlug}`, label: 'This season' },
  { to: `/fpl/player-scout/${recordSlug}`, label: 'Career record' },
];
