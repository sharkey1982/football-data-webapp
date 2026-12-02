// /admin/ask-log (2 Dec 2026): admins see every public question with how it went.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/auth', () => ({ useAuthOptional: () => ({ isAdmin: true }) }));
vi.mock('../lib/askAdminApi', () => ({
  getAskLog: vi.fn().mockResolvedValue({
    summary: { today: 3, visitors_today: 1, week: 3, month_to_date: 3, total: 3, refused: 1, errors: 0, spend_today: 0.12, spend_month: 0.12,
      cap_day: 3, cap_month: 40, per_visitor: 5, enabled: true },
    rows: [
      { run_id: 2, at: '2026-12-02T18:03:37Z', question: 'dame el 11 que pondrías de titular', fpl_id: null, answer: 'No tengo una herramienta…',
        answer_type: 'refused', error: null, cost_usd: 0.017, seconds: 14.5, rounds: 2, prompt: 'ask_public_v3', visitor: 'e26c9b', tools: null },
      { run_id: 1, at: '2026-12-02T18:02:07Z', question: '¿Cuál es el mejor capitán general?', fpl_id: '870240', answer: 'Bruno Fernandes…',
        answer_type: 'answered', error: null, cost_usd: 0.05, seconds: 20, rounds: 3, prompt: 'ask_public_v3', visitor: 'e26c9b', tools: ['captain_options'] },
    ],
  }),
}));

import AskLogPage from '../pages/admin/AskLogPage';

describe('Ask the Shark questions (admin)', () => {
  it('lists the questions newest first with the summary, and filters to the ones not answered', async () => {
    render(<MemoryRouter><AskLogPage /></MemoryRouter>);
    expect(await screen.findByText('dame el 11 que pondrías de titular')).toBeInTheDocument();
    expect(screen.getByText('¿Cuál es el mejor capitán general?')).toBeInTheDocument();
    expect(screen.getByText('FPL team 870240')).toBeInTheDocument();
    expect(screen.getByText('cap $3 a day')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Not answered' }));
    expect(screen.queryByText('¿Cuál es el mejor capitán general?')).not.toBeInTheDocument();
    expect(screen.getByText('dame el 11 que pondrías de titular')).toBeInTheDocument();
  });
});
