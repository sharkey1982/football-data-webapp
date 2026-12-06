// Admin home (/admin, 2 Dec 2026; tabs 6 Dec 2026): Ask use and the cache,
// the questions Ask couldn't fully answer, masked sign-ups and accounts, FPL
// ID lookup counts, and every other admin page, each on its own tab.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/auth', () => ({ useAuthOptional: () => ({ isAdmin: true }) }));
vi.mock('../lib/askAdminApi', () => ({
  getAdminHome: () => Promise.resolve({
    ask: { today: 3, visitors_today: 2, week: 9, total: 12, from_cache: 4, spend_today: 0.12, spend_month: 0.9,
      saved_by_cache: 0.31, cap_day: 3, cap_month: 40, cache_hours: 3 },
    needs_work: [{ question: 'Who will win the NFL?', times: 2, last_at: '2026-12-02T20:00:00Z', how: 'no data', run_id: 7 }],
    repeated: [{ question: 'Who should I captain?', times: 5, from_cache: 4 }],
    recent: [{ run_id: 9, at: '2026-12-02T21:00:00Z', question: 'Who should I captain?', how: 'from cache', cost_usd: 0 }],
    signups: { confirmed: 2, pending: 0, rows: [{ email: 'c***@example.com', status: 'confirmed', at: '2026-12-01T10:00:00Z', fpl: true }] },
    accounts: { count: 1, rows: [{ email: 'a***@example.com', admin: true, at: '2026-09-01T10:00:00Z' }] },
  }),
  getFplLookups: () => Promise.resolve({
    days: [{ day: '2026-12-05', tool: 'live', lookups: 6, teams: 1 }, { day: '2026-12-05', tool: 'team', lookups: 1, teams: 1 }],
    totals: { live: { lookups: 20, team_days: 3 }, team: { lookups: 1, team_days: 1 }, ask: { lookups: 3, team_days: 1 } },
  }),
}));

import AdminHomePage from '../pages/admin/AdminHomePage';

describe('admin home', () => {
  it('opens on Ask questions; each tab shows its own section, addresses masked', async () => {
    render(<MemoryRouter initialEntries={['/admin']}><AdminHomePage /></MemoryRouter>);
    expect(await screen.findByText('Who will win the NFL?')).toBeInTheDocument();
    expect(screen.getByText('saved $0.31 this month')).toBeInTheDocument();
    expect(screen.getByText('5× (4 from cache)')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Ask questions/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('signups')).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Email sign-ups/ }));
    expect(screen.getByTestId('signups')).toHaveTextContent('c***@example.com');
    expect(screen.queryByText('Who will win the NFL?')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'FPL IDs' }));
    expect(await screen.findByTestId('fpl-lookups')).toHaveTextContent('FPL Live');
    expect(screen.getByText('20')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Accounts' }));
    expect(screen.getByTestId('accounts')).toHaveTextContent('a***@example.com');

    await user.click(screen.getByRole('tab', { name: 'Other tools' }));
    expect(screen.getByRole('link', { name: /Site traffic/ })).toHaveAttribute('href', '/admin/traffic');
    expect(document.body.textContent).not.toMatch(/[a-z]{2,}@example\.com/);
  });

  it('opens the tab named in the address', async () => {
    render(<MemoryRouter initialEntries={['/admin?tab=fpl']}><AdminHomePage /></MemoryRouter>);
    expect(await screen.findByTestId('fpl-lookups')).toBeInTheDocument();
  });
});
