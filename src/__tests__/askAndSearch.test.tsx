// Ask the Shark for everyone and the site search (2 Dec 2026).
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const askShark = vi.fn();
vi.mock('../lib/askApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/askApi')>('../lib/askApi');
  return { ...actual, askShark: (...a: unknown[]) => askShark(...a) };
});

import AskPage from '../pages/AskPage';
import { looksLikeQuestion, askPath, answerSources } from '../lib/askApi';
import { searchPages } from '../lib/siteSearch';

const ANSWER = {
  run_id: 1, answer: 'Groß (Brighton) projects 15.48 points.', answer_type: 'answered', error: null,
  follow_ups: ['What about defenders?'], tools: ['get_fpl_projections'], remaining: 4, limit: 5,
};

function renderAsk(entry: string | { pathname: string; search: string; state?: unknown }) {
  return render(
    <MemoryRouter initialEntries={[entry as never]}>
      <Routes>
        <Route path="/ask" element={<AskPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  askShark.mockReset();
  askShark.mockResolvedValue(ANSWER);
});

describe('Ask the Shark page', () => {
  it('a question in a link from elsewhere is only filled in, never asked (no question spent)', () => {
    renderAsk('/ask?q=Who%20should%20I%20captain%3F');
    expect(screen.getByLabelText('Your question')).toHaveValue('Who should I captain?');
    expect(askShark).not.toHaveBeenCalled();
  });

  it('a question from the site itself is asked straight away, once', async () => {
    renderAsk({ pathname: '/ask', search: '?q=Who%20should%20I%20captain%3F', state: { ask: true } });
    await screen.findByText('Groß (Brighton) projects 15.48 points.');
    expect(askShark).toHaveBeenCalledTimes(1);
    expect(askShark.mock.calls[0][0]).toBe('Who should I captain?');
    expect(screen.getByText('4 questions left today.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'FixtureShark projected points' })).toHaveAttribute('href', '/fpl');
    expect(screen.getByRole('button', { name: 'What about defenders?' })).toBeInTheDocument();
  });

  it('shows the limit message when the day’s questions are used up', async () => {
    const { AskLimitError } = await import('../lib/askApi');
    askShark.mockRejectedValue(new AskLimitError("That's today's questions used up. Ask the Shark resets at midnight UK time.", 'visitor_cap'));
    renderAsk('/ask');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Who should I captain this gameweek?' }));
    await screen.findByText(/today's questions used up/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled());
  });
});

describe('askApi helpers', () => {
  it('tells a question from a name', () => {
    expect(looksLikeQuestion('who should I captain')).toBe(true);
    expect(looksLikeQuestion('Saka or Palmer?')).toBe(true);
    expect(looksLikeQuestion('Arsenal')).toBe(false);
    expect(looksLikeQuestion('Bukayo Saka')).toBe(false);
  });
  it('builds the Ask address and readable sources', () => {
    expect(askPath(' Best pair for £15m? ')).toBe('/ask?q=Best%20pair%20for%20%C2%A315m%3F');
    expect(answerSources(['get_fpl_projections', 'find_entity', 'get_fpl_projections']).map((s) => s.label)).toEqual(['FixtureShark projected points']);
  });
});

describe('site search: pages', () => {
  it('finds menu pages by name, best match first', () => {
    const hits = searchPages('rate my team');
    expect(hits[0]).toMatchObject({ label: expect.stringMatching(/Rate My Team/), path: '/fpl/rate-my-team' });
  });
  it('ignores accents and case, and needs two letters', () => {
    expect(searchPages('LEAGUE TABLE').some((h) => h.path === '/table')).toBe(true);
    expect(searchPages('a')).toEqual([]);
  });
  it('never offers admin pages', () => {
    expect(searchPages('admin').every((h) => !h.path.startsWith('/admin'))).toBe(true);
  });
});
