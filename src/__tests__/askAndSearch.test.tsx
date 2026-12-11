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
    expect(screen.getByText('4 left today')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'FixtureShark projected points' })).toHaveAttribute('href', '/fpl/match-projections');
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
    expect(searchPages('LEAGUE TABLE').some((h) => h.path === '/football/table')).toBe(true);
    expect(searchPages('a')).toEqual([]);
  });
  it('never offers admin pages', () => {
    expect(searchPages('admin').every((h) => !h.path.startsWith('/admin'))).toBe(true);
  });
});

describe('captain card (2 Dec 2026)', () => {
  it('draws the options from the tool data, with the page links under the answer', async () => {
    askShark.mockResolvedValue({
      ...ANSWER, tools: ['captain_options'],
      cards: [{ kind: 'captain', gameweek: 14, chosen_from: 'your starting XI', options: [
        { player: 'Haaland', fixture: 'Brentford (away)', projected_points: 6.73, start_chance: 0.88, chance_goal_or_assist: 0.55, median: 6,
          range_10_to_90: [1, 12], chance_2_or_fewer: 0.45, chance_10_plus: 0.23, chance_most_points_of_these: 0.34, is_current_captain: true },
        { player: 'Tavernier', fixture: 'Hull City (home)', projected_points: 6.2, start_chance: 0.88, chance_goal_or_assist: 0.5, median: 6,
          range_10_to_90: [1, 12], chance_2_or_fewer: 0.31, chance_10_plus: 0.18, chance_most_points_of_these: 0.29 },
      ] }],
      pages: [{ path: '/fpl/player-points', label: 'Captain planner' }],
    });
    renderAsk({ pathname: '/ask', search: '?q=Who%20should%20I%20captain%3F', state: { ask: true } });
    const fig = await screen.findByRole('figure', { name: 'Captain options for gameweek 14' });
    expect(fig).toHaveTextContent('Haaland');
    expect(fig).toHaveTextContent('Brentford (away)');
    expect(fig).toHaveTextContent('6.7');
    expect(fig).toHaveTextContent('34%');
    expect(fig).toHaveTextContent('blanks 45%');
    expect(screen.getByRole('link', { name: /Captain planner/ })).toHaveAttribute('href', '/fpl/player-points');
  });
});

describe('team card (2 Dec 2026)', () => {
  it('draws the best XI by position with the captain, total and bench', async () => {
    askShark.mockResolvedValue({
      ...ANSWER, tools: ['best_fpl_xi'],
      cards: [{ kind: 'xi', gameweek: 14, chosen_from: 'your squad', formation: '3-4-3', captain: 'Haaland', total_points: 50.7,
        xi: [
          { player: 'Verbruggen', pos: 'GK', points: 3.51, fixture: 'Wolves (away)' },
          { player: 'Konsa', pos: 'DEF', points: 3.29 }, { player: 'De Cuyper', pos: 'DEF', points: 3.71 }, { player: 'Jacquet', pos: 'DEF', points: 2.81 },
          { player: 'Tavernier', pos: 'MID', points: 6.13 }, { player: 'Groß', pos: 'MID', points: 4.5 }, { player: 'Palmer', pos: 'MID', points: 4.11 }, { player: 'Wirtz', pos: 'MID', points: 3.94 },
          { player: 'Haaland', pos: 'FWD', points: 6.69, fixture: 'Brentford (away)' }, { player: 'N.Jackson', pos: 'FWD', points: 6.15 }, { player: 'Calvert-Lewin', pos: 'FWD', points: 5.84 },
        ],
        bench: [{ player: 'Kinsky', pos: 'GK', points: 0.1 }, { player: 'Rogers', pos: 'MID', points: 3.2 }] }],
    });
    renderAsk({ pathname: '/ask', search: '?q=best%20XI', state: { ask: true } });
    const fig = await screen.findByRole('figure', { name: 'Starting XI for gameweek 14' });
    expect(fig).toHaveTextContent('3-4-3');
    expect(fig).toHaveTextContent('50.7');
    expect(fig).toHaveTextContent('HaalandC Brentford (away)');
    expect(fig).toHaveTextContent('Bench: Kinsky 0.1 · Rogers 3.2');
  });
});

describe('table card (3 Dec 2026)', () => {
  it('draws a list answer as a table with a bar for the ranked figure', async () => {
    askShark.mockResolvedValue({
      ...ANSWER, tools: ['get_site_data'],
      cards: [{ kind: 'table', title: 'FPL Value for Money', columns: ['web_name', 'team_name', 'price', 'points_per_million'], metric: 'points_per_million',
        rows: [['Groß', 'Brighton', 6.4, 12.34], ['Rudoni', 'Coventry', 5, 12.2]], more: 18 }],
      pages: [{ path: '/fpl/value', label: 'Value for Money' }],
    });
    renderAsk({ pathname: '/ask', search: '?q=best%20value', state: { ask: true } });
    const fig = await screen.findByRole('figure', { name: 'FPL Value for Money' });
    expect(fig).toHaveTextContent('Pts per £m');
    expect(fig).toHaveTextContent('Groß');
    expect(fig).toHaveTextContent('12.34');
    expect(fig).toHaveTextContent('and 18 more');
    expect(screen.getByRole('link', { name: /Value for Money/ })).toHaveAttribute('href', '/fpl/value');
  });
});
