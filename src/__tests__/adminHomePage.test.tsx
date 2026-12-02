// Admin home (/admin, 2 Dec 2026): Ask use and the cache, the questions Ask
// couldn't fully answer, and masked sign-ups and accounts.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
}));

import AdminHomePage from '../pages/admin/AdminHomePage';

describe('admin home', () => {
  it('shows Ask use, the gaps to close and masked addresses only', async () => {
    render(<MemoryRouter><AdminHomePage /></MemoryRouter>);
    expect(await screen.findByText('Who will win the NFL?')).toBeInTheDocument();
    expect(screen.getByText('saved $0.31 this month')).toBeInTheDocument();
    expect(screen.getByText('5× (4 from cache)')).toBeInTheDocument();
    expect(screen.getByTestId('signups')).toHaveTextContent('c***@example.com');
    expect(screen.getByTestId('accounts')).toHaveTextContent('a***@example.com');
    expect(document.body.textContent).not.toMatch(/[a-z]{2,}@example\.com/);
  });
});
