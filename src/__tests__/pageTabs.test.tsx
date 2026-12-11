// Pages that belong together share one tab bar (11 Dec 2026 site tidy).
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PageTabs, { MODEL_TABS, playerTabs } from '../components/PageTabs';

describe('PageTabs', () => {
  it('marks the page you are on', () => {
    render(<MemoryRouter initialEntries={['/football/model-scorecard']}><PageTabs tabs={MODEL_TABS} label="Model track record" /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Against the market' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Accuracy' })).not.toHaveAttribute('aria-current');
  });
  it('joins a player’s season and career pages', () => {
    expect(playerTabs('bukayo-saka', 'bukayo-saka').map((t) => t.to)).toEqual(['/fpl/players/bukayo-saka', '/fpl/player-scout/bukayo-saka']);
  });
});
