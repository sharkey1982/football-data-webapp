// Football fixture heat map (/football/fixture-heat-map, 11 Dec 2026): the
// Championship by default, rounds as columns, kindest run first.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const cell = (mw: number, opp: string, home: boolean, gf: number, ga: number) => ({
  fixture_id: mw * 100 + gf * 10, kickoff_date: '2026-12-12', matchweek: mw, opponent_team_id: 9, opponent_name: opp, is_home: home,
  expected_goals_for: gf, expected_goals_against: ga, clean_sheet_probability: Math.exp(-ga), goals_source: 'market' as const,
  model_goals_for: gf, model_goals_against: ga, model_clean_sheet_probability: Math.exp(-ga), fpl_fdr: null,
  opponent_attack_strength: 1, opponent_defence_strength: 1,
});

const getLeagues = vi.fn().mockResolvedValue([{ league_id: 1, code: 'E0', name: 'Premier League' }, { league_id: 2, code: 'E1', name: 'Championship' }]);
vi.mock('../lib/referenceApi', () => ({
  getLeagues: () => getLeagues(),
  getMostRecentFixtureSeason: () => Promise.resolve({ season_id: 13, label: '2026/27', start_year: 2026 }),
}));
const getFantasyFixtureDifficulty = vi.fn().mockResolvedValue({
  fitRun: null, ratings: [],
  teams: [
    { team_id: 1, team_name: 'Hull', fixtures: [cell(21, 'Stoke', false, 0.9, 1.8), cell(22, 'Derby', true, 1.1, 1.4)] },
    { team_id: 2, team_name: 'Leeds', fixtures: [cell(21, 'Luton', true, 2.2, 0.7), cell(22, 'Wrexham', false, 1.9, 0.9)] },
  ],
});
vi.mock('../lib/modelApi', () => ({ getFantasyFixtureDifficulty: (...a: unknown[]) => getFantasyFixtureDifficulty(...a) }));

import LeagueHeatMapPage from '../pages/football/LeagueHeatMapPage';
import { difficulty } from '../pages/football/LeagueHeatMapPage';

describe('league fixture heat map', () => {
  it('colours on the absolute scale', () => {
    expect(difficulty('attack', 2.4)).toBe(1);
    expect(difficulty('attack', 0.8)).toBe(5);
    expect(difficulty('defence', 0.8)).toBe(1);
    expect(difficulty('defence', 1.5)).toBe(3);
  });

  it('opens on the Premier League, in league order; ?league= picks the Championship', async () => {
    render(<MemoryRouter initialEntries={['/football/fixture-heat-map']}><LeagueHeatMapPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Premier League Fixture Heat Map');
    expect(screen.getAllByRole('option').map((o) => o.textContent).slice(0, 4)).toEqual(['Premier League', 'Championship', 'League One', 'League Two']);
    await screen.findByText('R21');
    cleanup();
  });

  it('shows the Championship by round, kindest run first, and flips for goals against', async () => {
    render(<MemoryRouter initialEntries={['/football/fixture-heat-map?league=championship']}><LeagueHeatMapPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Championship Fixture Heat Map');
    await screen.findByText('R21');
    expect(getFantasyFixtureDifficulty).toHaveBeenCalledWith(2, 13);
    expect(screen.getAllByTestId('team-row-name').map((t) => t.textContent)[0]).toContain('Leeds');
    expect(screen.getByText('LUT - H')).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Goals against' }));
    // Leeds still kindest: fewest expected against.
    expect(screen.getAllByTestId('team-row-name').map((t) => t.textContent)[0]).toContain('Leeds');
    expect(screen.getByTestId('heat-map-note')).toHaveTextContent('Green is 1 or fewer goals expected against');
  });
});
