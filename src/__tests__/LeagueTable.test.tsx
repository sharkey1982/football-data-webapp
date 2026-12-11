import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import LeagueTable from '../pages/LeagueTable';
import * as api from '../lib/api';
import * as fixturesApi from '../lib/fixturesApi';

vi.mock('../lib/teamSlugs', () => ({ useTeamSlugs: () => new Map([[42, 'fulham']]) }));
vi.mock('../lib/api', async () => {
  return {
    getLeagues: vi.fn(),
    getCountries: vi.fn(),
    getLeagueIdsWithResults: vi.fn(),
    getSeasons: vi.fn(),
    getLeagueTable: vi.fn(),
    getPointsRace: vi.fn(),
    getLeagueNamesForSeason: vi.fn(),
  };
});

vi.mock('../lib/fixturesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/fixturesApi')>('../lib/fixturesApi');
  return { ...actual, getReportedUnconfirmed: vi.fn() };
});

const mockedApi = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockedReported = fixturesApi as unknown as Record<string, ReturnType<typeof vi.fn>>;

/** Renders the Fixtures route's query string so a navigation can be asserted on. */
function FixturesProbe() {
  const [params] = useSearchParams();
  return <div data-testid="fixtures-probe">{params.toString()}</div>;
}

beforeEach(() => {
  // Default: every mocked league has results; individual tests narrow it.
  mockedApi.getLeagueIdsWithResults.mockResolvedValue([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // Default: every division has today's name in the chosen season.
  mockedApi.getLeagueNamesForSeason.mockResolvedValue(new Map());
  mockedReported.getReportedUnconfirmed.mockResolvedValue([]);
});

describe('LeagueTable page', () => {
  it('only offers countries (and divisions) that have results', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
      { league_id: 2, code: 'N1', name: 'Eredivisie', country_id: 11, competition_type: 'league' },
      { league_id: 3, code: 'X1', name: 'Empty League', country_id: 7, competition_type: 'league' },
      { league_id: 9, code: 'UCL', name: 'Champions League', country_id: 3, competition_type: 'cup' },
    ]);
    mockedApi.getCountries.mockResolvedValue([
      { country_id: 1, name: 'England', code: null },
      { country_id: 11, name: 'Netherlands', code: null },
      { country_id: 7, name: 'Norway', code: null },
      { country_id: 3, name: 'Europe', code: null },
      { country_id: 29, name: 'Georgia', code: null },
    ]);
    mockedApi.getLeagueIdsWithResults.mockResolvedValue([1, 2, 9]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    mockedApi.getLeagueTable.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/football/table']}>
        <LeagueTable />
      </MemoryRouter>
    );

    await screen.findByRole('option', { name: 'Netherlands' });
    expect(screen.getByRole('option', { name: 'England' })).toBeInTheDocument();
    // League exists but has no results / only cup results / no league at all.
    expect(screen.queryByRole('option', { name: 'Norway' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Europe' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Georgia' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Empty League/ })).not.toBeInTheDocument();
  });

  it('drops a URL country that has no results back to All countries', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
    ]);
    mockedApi.getCountries.mockResolvedValue([
      { country_id: 1, name: 'England', code: null },
      { country_id: 29, name: 'Georgia', code: null },
    ]);
    mockedApi.getLeagueIdsWithResults.mockResolvedValue([1]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    mockedApi.getLeagueTable.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/football/table?country=29']}>
        <LeagueTable />
      </MemoryRouter>
    );

    // The Division list only fills once the country has fallen back to All
    // (a select's DOM value reads '' for an unknown value, so assert on this).
    await screen.findByRole('option', { name: /Premier League/ });
    expect(screen.queryByRole('option', { name: 'Georgia' })).not.toBeInTheDocument();
    const countrySelect = screen.getAllByRole('combobox')[0] as HTMLSelectElement;
    expect(countrySelect.value).toBe('');
  });

  it('excludes cup competitions from the Division dropdown and shows deduction annotations', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
      { league_id: 6, code: 'LC', name: 'Carabao Cup', country_id: 1, competition_type: 'cup' },
    ]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    mockedApi.getLeagueTable.mockResolvedValue([
      {
        team_id: 1, team_name: 'Arsenal', played: 3, won: 3, drawn: 0, lost: 0,
        goalsFor: 6, goalsAgainst: 1, goalDifference: 5,
        pointsBeforeAdjustment: 9, pointsAdjustment: 0, points: 9, deductions: [],
      },
      {
        team_id: 2, team_name: 'Everton', played: 3, won: 2, drawn: 0, lost: 1,
        goalsFor: 5, goalsAgainst: 3, goalDifference: 2,
        pointsBeforeAdjustment: 12, pointsAdjustment: -6, points: 6,
        deductions: [{ deduction_id: 1, league_id: 1, season_id: 13, team_id: 2, points: -6, reason: 'Breach of profitability rules', effective_date: null, created_at: '' }],
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/football/table']}>
        <LeagueTable />
      </MemoryRouter>
    );

    await screen.findByText('Arsenal');

    // Each filter is named by its label (audit S-12).
    for (const name of ['Country', 'Division', 'Season']) expect(screen.getByLabelText(name).tagName).toBe('SELECT');

    // Cup competitions never appear in the Division dropdown here.
    expect(screen.queryByRole('option', { name: /Carabao Cup/ })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Premier League/ })).toBeInTheDocument();

    // Rows render in the order getLeagueTable already sorted them.
    const teamCells = screen.getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(teamCells[0]).toContain('Arsenal');
    expect(teamCells[1]).toContain('Everton');

    // Deducted team shows its adjusted points and the annotation/footnote.
    expect(screen.getByText('(-6)')).toBeInTheDocument();
    expect(screen.getByText(/Breach of profitability rules/)).toBeInTheDocument();
  });

  it('links each team name to its own team page', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
    ]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    mockedApi.getLeagueTable.mockResolvedValue([
      {
        team_id: 42, team_name: 'Fulham', played: 3, won: 1, drawn: 1, lost: 1,
        goalsFor: 3, goalsAgainst: 3, goalDifference: 0,
        pointsBeforeAdjustment: 4, pointsAdjustment: 0, points: 4, deductions: [],
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/football/table']}>
        <Routes>
          <Route path="/football/table" element={<LeagueTable />} />
          <Route path="/football/fixtures" element={<FixturesProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('link', { name: 'Fulham' })).toHaveAttribute('href', '/football/teams/fulham');
  });

  it('names divisions as they were in a historic season, and as today for the current one', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
      { league_id: 2, code: 'E1', name: 'Championship', country_id: 1, competition_type: 'league' },
      { league_id: 5, code: 'EC', name: 'National League', country_id: 1, competition_type: 'league' },
    ]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    // season_id is not in date order: 1998/99 is id 20, after 2026/27 = 13.
    mockedApi.getSeasons.mockResolvedValue([
      { season_id: 13, label: '2627', start_year: 2026, end_year: 2027 },
      { season_id: 20, label: '9899', start_year: 1998, end_year: 1999 },
    ]);
    mockedApi.getLeagueTable.mockResolvedValue([]);
    mockedApi.getLeagueNamesForSeason.mockImplementation(async (seasonId: number) =>
      seasonId === 20
        ? new Map([[1, 'Premier League'], [2, 'First Division'], [5, 'Football Conference']])
        : new Map([[1, 'Premier League'], [2, 'Championship'], [5, 'National League']])
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/football/table?league=2&season=20']}>
        <LeagueTable />
      </MemoryRouter>
    );

    expect(await screen.findByRole('option', { name: 'E1 \u2014 First Division' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'EC \u2014 Football Conference' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Championship/ })).not.toBeInTheDocument();
    expect(mockedApi.getLeagueNamesForSeason).toHaveBeenCalledWith(20);

    // Back to the current season: today's names.
    await user.selectOptions(screen.getAllByRole('combobox')[2], '13');
    expect(await screen.findByRole('option', { name: 'E1 \u2014 Championship' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /First Division/ })).not.toBeInTheDocument();
  });

  it('falls back to today\u2019s division names if the era lookup fails', async () => {
    mockedApi.getLeagues.mockResolvedValue([{ league_id: 2, code: 'E1', name: 'Championship', country_id: 1, competition_type: 'league' }]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 20, label: '9899', start_year: 1998, end_year: 1999 }]);
    mockedApi.getLeagueTable.mockResolvedValue([]);
    mockedApi.getLeagueNamesForSeason.mockRejectedValue(new Error('network'));
    render(<MemoryRouter initialEntries={['/football/table?league=2&season=20']}><LeagueTable /></MemoryRouter>);
    expect(await screen.findByRole('option', { name: 'E1 \u2014 Championship' })).toBeInTheDocument();
  });

  it('toggles between the table and a timelapse, loading the race only when asked', async () => {
    mockedApi.getLeagues.mockResolvedValue([{ league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' }]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 12, label: '2526', start_year: 2025, end_year: 2026 }]);
    mockedApi.getLeagueTable.mockResolvedValue([
      { team_id: 1, team_name: 'Arsenal', played: 2, won: 2, drawn: 0, lost: 0, goalsFor: 4, goalsAgainst: 0, goalDifference: 4, pointsBeforeAdjustment: 6, pointsAdjustment: 0, points: 6, deductions: [] },
    ]);
    mockedApi.getPointsRace.mockReset();
    mockedApi.getPointsRace.mockResolvedValue({ frames: 2, series: [{ id: 1, name: 'Arsenal', values: [3, 6] }, { id: 2, name: 'Chelsea', values: [1, 4] }] });
    render(<MemoryRouter initialEntries={['/football/table?league=1&season=12']}><Routes><Route path="/football/table" element={<LeagueTable />} /></Routes></MemoryRouter>);
    const toggle = await screen.findByRole('button', { name: 'Timelapse' });
    expect(screen.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    expect(mockedApi.getPointsRace).not.toHaveBeenCalled();
    await userEvent.click(toggle);
    expect(await screen.findByRole('list', { name: 'Points, After 2 games' })).toBeInTheDocument();
    expect(mockedApi.getPointsRace).toHaveBeenCalledWith(1, 12);
    expect(screen.queryByRole('table', { name: /league table/i })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.queryByRole('list', { name: /Points,/ })).toBeNull();
  });

  it('explains a split season and a season ranked on points per game', async () => {
    mockedApi.getLeagues.mockResolvedValue([
      { league_id: 1, code: 'E0', name: 'Premier League', country_id: 1, competition_type: 'league' },
    ]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    const base = { played: 40, won: 20, drawn: 10, lost: 10, goalsFor: 60, goalsAgainst: 40, goalDifference: 20, pointsAdjustment: 0, deductions: [], rankedOn: 'points per game' };
    mockedApi.getLeagueTable.mockResolvedValue([
      { ...base, team_id: 1, team_name: 'Club A', pointsBeforeAdjustment: 50, points: 50, splitGroup: 1, splitAdjustment: -25 },
      { ...base, team_id: 2, team_name: 'Club B', pointsBeforeAdjustment: 48, points: 48, splitGroup: 2, splitAdjustment: -23 },
    ]);

    render(
      <MemoryRouter initialEntries={['/football/table']}>
        <LeagueTable />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Split season/)).toHaveTextContent('points were halved at the split');
    expect(screen.getByText(/ranked on points per game/)).toBeInTheDocument();
    expect(screen.getByText('Club B').closest('tr')?.className).toContain('border-t-2');
  });

  it('lists reported results that are not yet in the table', async () => {
    mockedApi.getLeagues.mockResolvedValue([{ league_id: 5, code: 'EC', name: 'National League', country_id: 1, competition_type: 'league' }]);
    mockedApi.getCountries.mockResolvedValue([{ country_id: 1, name: 'England', code: 'EN' }]);
    mockedApi.getSeasons.mockResolvedValue([{ season_id: 13, label: '2627', start_year: 2026, end_year: 2027 }]);
    mockedApi.getLeagueTable.mockResolvedValue([
      { team_id: 70, team_name: 'Southend', played: 9, won: 5, drawn: 2, lost: 2, goalsFor: 20, goalsAgainst: 10, goalDifference: 10,
        pointsBeforeAdjustment: 17, pointsAdjustment: 0, points: 17, deductions: [] },
    ]);
    mockedReported.getReportedUnconfirmed.mockResolvedValue([
      { fixture_id: 4418, kickoff_date: '2026-09-26', home_team_name: 'Southend', away_team_name: 'Barrow', home_goals: 2, away_goals: 4 },
    ]);
    render(
      <MemoryRouter initialEntries={['/football/table?league=5&season=13']}>
        <LeagueTable />
      </MemoryRouter>
    );
    const note = await screen.findByTestId('reported-results');
    expect(note.textContent).toContain('1 provisional result, not yet in this table');
    expect(note.textContent).toContain('Sat 26 Sep: Southend 2\u20134 Barrow');
    expect(mockedReported.getReportedUnconfirmed).toHaveBeenCalledWith(5, 13);
  });
});
