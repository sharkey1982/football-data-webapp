// /fpl/fixtures holds both FPL fixture views since 11 Dec 2026; /fantasy redirects to the heat map tab.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../lib/fplFixturesGrid', async () => {
  const actual = await vi.importActual<typeof import('../lib/fplFixturesGrid')>('../lib/fplFixturesGrid');
  return { ...actual, getFplFixturesGrid: () => new Promise(() => {}) };
});
vi.mock('../pages/FantasyFixtures', () => ({ default: ({ embedded }: { embedded?: boolean }) => <p>heat map {embedded ? 'embedded' : 'alone'}</p> }));
vi.mock('../lib/teamSlugs', () => ({ useTeamSlugs: () => new Map() }));

import FplFixturesPage from '../pages/fpl/FplFixturesPage';

function Where() { const l = useLocation(); return <span data-testid="where">{l.pathname + l.search}</span>; }

describe('FPL fixtures page', () => {
  it('opens on the gameweek grid and switches to the heat map tab', async () => {
    render(<MemoryRouter initialEntries={['/fpl/fixtures']}><Routes><Route path="/fpl/fixtures" element={<><FplFixturesPage /><Where /></>} /></Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Fixtures');
    expect(screen.getByRole('tab', { name: 'Gameweeks and cup games' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Loading fixtures…')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Heat map and FDR' }));
    expect(screen.getByText('heat map embedded')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/fpl/fixtures?view=heat-map');
  });

  it('opens straight on the heat map from the old address', () => {
    render(<MemoryRouter initialEntries={['/fpl/fixtures?view=heat-map']}><Routes><Route path="/fpl/fixtures" element={<FplFixturesPage />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('tab', { name: 'Heat map and FDR' })).toHaveAttribute('aria-selected', 'true');
  });
});
