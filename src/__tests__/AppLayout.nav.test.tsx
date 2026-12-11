import React from 'react';
import * as authLib from '../lib/auth';

// The Admin menu now depends on who's looking, so the tests have to say.
vi.mock('../lib/auth', async () => {
  const actual = await vi.importActual<typeof authLib>('../lib/auth');
  return { ...actual, useAuthOptional: vi.fn() };
});
const mockedAuth = authLib as unknown as Record<string, ReturnType<typeof vi.fn>>;

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppLayout from '../components/AppLayout';

function Stub() {
  return <div>page content</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Stub />} />
          <Route path="football" element={<Stub />} />
          <Route path="fixtures" element={<Stub />} />
          <Route path="table" element={<Stub />} />
          <Route path="team-strength" element={<Stub />} />
          <Route path="teams" element={<Stub />} />
          <Route path="preview" element={<Stub />} />
          <Route path="fantasy" element={<Stub />} />
          <Route path="fpl/start" element={<Stub />} />
          <Route path="fpl" element={<Stub />} />
          <Route path="fpl/optimal-squad" element={<Stub />} />
          <Route path="fpl/player-points" element={<Stub />} />
          <Route path="fpl/tactical-roles" element={<Stub />} />
          <Route path="results-data" element={<Stub />} />
          <Route path="source-data" element={<Stub />} />
          <Route path="*" element={<Stub />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

const main = () => screen.getByRole('navigation', { name: 'Main navigation' });
// The row of a section's own pages under the header (2 Dec 2026).
const row = () => screen.queryByRole('navigation', { name: /pages$/ });
const lit = (el: HTMLElement) => el.getAttribute('aria-current') === 'page' || el.className.includes('border-amber-500');

describe('AppLayout main nav', () => {
  beforeEach(() => {
    // Default: an admin is looking, so the Admin menu renders.
    mockedAuth.useAuthOptional.mockReturnValue({ isAdmin: true });
  });

  it('section names link straight to their landing pages -- no dropdowns (Chris, 2 Dec 2026)', () => {
    renderAt('/');
    const m = within(main());
    expect(m.getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/today');
    expect(m.getByRole('link', { name: /^Club/ })).toHaveAttribute('href', '/football');
    expect(m.getByRole('link', { name: /^FPL/ })).toHaveAttribute('href', '/fpl');
    expect(m.getByRole('link', { name: /^NFL/ })).toHaveAttribute('href', '/nfl');
    expect(m.getByRole('link', { name: /^Tennis/ })).toHaveAttribute('href', '/tennis');
    expect(m.getByRole('link', { name: /^Intnl/ })).toHaveAttribute('href', '/international');
    expect(m.getByRole('link', { name: 'Play & Learn' })).toHaveAttribute('href', '/play/beat-the-shark/');
    expect(m.queryByRole('button', { name: /^Club|^FPL|^Play/ })).not.toBeInTheDocument();
    // Admin keeps its dropdown, for admins only.
    expect(m.getByRole('button', { name: /^Admin/ })).toBeInTheDocument();
  });

  it('has Ask the Shark and the site search in the header', () => {
    renderAt('/');
    expect(screen.getByRole('link', { name: 'Ask' })).toHaveAttribute('href', '/ask');
    expect(screen.getAllByRole('combobox', { name: 'Search FixtureShark' }).length).toBeGreaterThan(0);
  });

  it('lights the section a page is in, and none on the home page', () => {
    renderAt('/football/fixtures');
    expect(within(main()).getByRole('link', { name: /^Club/ })).toHaveAttribute('aria-current', 'true');
    cleanup();
    renderAt('/');
    for (const name of [/^Club/, /^FPL/, /^NFL/]) {
      expect(within(main()).getByRole('link', { name })).not.toHaveAttribute('aria-current');
    }
    expect(row()).not.toBeInTheDocument();
  });

  it('shows the section pages in a row under the header, grouped as on the Club home (11 Dec 2026)', () => {
    renderAt('/football/fixtures');
    const r = within(row()!);
    for (const group of ['This week', 'Teams & tables', 'History', 'Insights & model', 'Money & data']) expect(r.getByRole('link', { name: group })).toHaveAttribute('href', '/football');
    expect(r.queryByRole('link', { name: 'Discover' })).not.toBeInTheDocument();
    expect(r.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/football');
    expect(r.getByRole('link', { name: 'The Boardroom' })).toHaveAttribute('href', '/football/finance');
    expect(r.getByRole('link', { name: 'Compare Club Finances' })).toHaveAttribute('href', '/football/finance/compare');
    expect(r.getByRole('link', { name: 'Team Strength' })).toHaveAttribute('href', '/football/team-strength');
    // Validate folded into Predict; Configure moved to Admin; Browse renamed.
    expect(r.queryByText('Validate')).not.toBeInTheDocument();
    expect(r.queryByText('Configure')).not.toBeInTheDocument();
    expect(r.queryByText('Browse')).not.toBeInTheDocument();
  });

  it('lights Overview on a landing page', () => {
    renderAt('/fpl');
    expect(lit(within(row()!).getByRole('link', { name: 'Overview' }))).toBe(true);
  });

  it('lights Optimiser, not Match Projections, on /fpl/optimal-squad', () => {
    renderAt('/fpl/optimal-squad');
    const r = within(row()!);
    expect(lit(r.getByRole('link', { name: 'Optimiser' }))).toBe(true);
    expect(lit(r.getByRole('link', { name: 'Match Projections' }))).toBe(false);
  });

  it('lights Match Projections, not Optimiser, on /fpl itself', () => {
    renderAt('/fpl/match-projections');
    const r = within(row()!);
    expect(lit(r.getByRole('link', { name: 'Match Projections' }))).toBe(true);
    expect(lit(r.getByRole('link', { name: 'Optimiser' }))).toBe(false);
  });

  it('lights only Player Projections on /fpl/player-points', () => {
    renderAt('/fpl/player-points');
    const r = within(row()!);
    expect(lit(r.getByRole('link', { name: 'Player Projections' }))).toBe(true);
    expect(lit(r.getByRole('link', { name: 'Match Projections' }))).toBe(false);
    expect(lit(r.getByRole('link', { name: 'Optimiser' }))).toBe(false);
    // The heat map is a tab of Fixtures since 11 Dec 2026.
    expect(r.getByRole('link', { name: 'Fixtures' })).toHaveAttribute('href', '/fpl/fixtures');
  });

  it('Team Strength is a Football page: visiting it lights Club and the page in the row', () => {
    renderAt('/football/team-strength');
    expect(within(main()).getByRole('link', { name: /^Club/ })).toHaveAttribute('aria-current', 'true');
    expect(lit(within(row()!).getByRole('link', { name: 'Team Strength' }))).toBe(true);
    expect(lit(within(row()!).getByRole('link', { name: 'League Table' }))).toBe(false);
  });

  it('the Admin menu holds operational tools only -- Optimiser is a Fantasy feature', async () => {
    renderAt('/');
    const user = userEvent.setup();
    const button = within(main()).getByRole('button', { name: /^Admin/ });
    await user.click(button);
    const menu = within(document.getElementById(button.getAttribute('aria-controls')!)!);
    expect(menu.getByRole('link', { name: 'Team Strength Admin' })).toHaveAttribute('href', '/admin/team-ratings');
    expect(menu.getAllByRole('link', { name: 'Data Health' }).length).toBeGreaterThan(0);
    expect(menu.queryByRole('link', { name: 'Optimiser' })).not.toBeInTheDocument();
  });

  const crumbs = () => screen.queryByRole('navigation', { name: 'Breadcrumb' });

  it('treats Results Data as a Football page now it lives under Discover', () => {
    renderAt('/football/results-data');
    expect(within(crumbs()!).getByRole('link', { name: 'Football' })).toHaveAttribute('href', '/football');
  });

  it('shows a breadcrumb on a Football destination page: hub link, then the page itself as plain text', () => {
    renderAt('/football/team-strength');
    const nav = crumbs()!;
    expect(within(nav).getByRole('link', { name: 'Football' })).toHaveAttribute('href', '/football');
    expect(within(nav).getByText('Team Strength')).toHaveAttribute('aria-current', 'page');
  });

  it('shows a breadcrumb on a Fantasy destination page, pointing at /fpl/start', () => {
    renderAt('/fpl/optimal-squad');
    expect(within(crumbs()!).getByRole('link', { name: 'Fantasy Premier League' })).toHaveAttribute('href', '/fpl');
    expect(within(crumbs()!).getByText('Optimiser')).toHaveAttribute('aria-current', 'page');
  });

  it('links the menu page back up from a page beneath it (a team page under Your Team)', () => {
    renderAt('/football/teams/arsenal');
    expect(within(crumbs()!).getByRole('link', { name: 'Your Team' })).toHaveAttribute('href', '/football/teams');
  });

  it('picks the most specific menu page a path sits under', () => {
    renderAt('/football/history/trends/premier-league');
    expect(within(crumbs()!).getByRole('link', { name: 'Historic Trends' })).toHaveAttribute('href', '/football/history/trends');
  });

  it('shows no breadcrumb on the hub pages themselves, the landing page, or Admin pages -- there is nothing to loop back to', () => {
    for (const path of ['/football', '/fpl', '/', '/source-data']) {
      renderAt(path);
      expect(crumbs()).not.toBeInTheDocument();
      cleanup();
    }
  });

  it('hides the Admin menu entirely from a visitor who is not a signed-in admin', () => {
    mockedAuth.useAuthOptional.mockReturnValue(null);
    renderAt('/');
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
    expect(within(main()).getByRole('link', { name: /^Club/ })).toBeInTheDocument();
    expect(within(main()).getByRole('link', { name: /^FPL/ })).toBeInTheDocument();
  });

  it('always leaves a way in to sign in, even with the Admin menu hidden', () => {
    mockedAuth.useAuthOptional.mockReturnValue(null);
    renderAt('/');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('drops the sign-in link once an admin is signed in', () => {
    mockedAuth.useAuthOptional.mockReturnValue({ isAdmin: true });
    renderAt('/');
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('International: on the women’s side the section links go to the women’s pages', () => {
    renderAt('/international/teams');
    expect(within(row()!).queryByRole('link', { name: /Women/ })).not.toBeInTheDocument();
    expect(within(row()!).getByRole('link', { name: 'Your Team' }).getAttribute('href')).toBe('/international/teams');
    cleanup();
    renderAt('/international/women/teams');
    expect(within(row()!).getByRole('link', { name: 'Your Team' }).getAttribute('href')).toBe('/international/women/teams');
    expect(within(row()!).getByRole('link', { name: 'Overview' }).getAttribute('href')).toBe('/international/women');
    expect(within(main()).getByRole('link', { name: /^Intnl/ }).getAttribute('href')).toBe('/international/women');
  });

  it('every Beat the Shark game is listed under All pages, as plain links to the game site', () => {
    renderAt('/');
    const all = screen.getByText('All pages').closest('details')!;
    const w = within(all);
    expect(w.getByRole('link', { name: 'World Cup', hidden: true })).toHaveAttribute('href', '/play/beat-the-shark/world-cup/');
    expect(w.getByRole('link', { name: 'Tennis: Nations Cup', hidden: true })).toHaveAttribute('href', '/play/beat-the-shark/nations-cup/');
    expect(w.getByRole('link', { name: 'Blackjack: all the games', hidden: true })).toHaveAttribute('href', '/play/beat-the-shark/blackjack/');
    expect(w.getByRole('link', { name: 'Poker: heads-up v the Shark', hidden: true })).toHaveAttribute('href', '/play/beat-the-shark/poker/?mode=match');
  });

  it('the phone menu opens with search and the sections, and closes on Escape', async () => {
    renderAt('/');
    const user = userEvent.setup();
    const burger = screen.getByRole('button', { name: 'Menu' });
    await user.click(burger);
    expect(burger).toHaveAttribute('aria-expanded', 'true');
    const panel = within(document.getElementById('mobile-menu')!);
    expect(panel.getByRole('combobox', { name: 'Search FixtureShark' })).toBeInTheDocument();
    expect(panel.getByRole('link', { name: /^FPL/ })).toHaveAttribute('href', '/fpl');
    // Ask, My and Updates are in the bar itself (2 Dec 2026).
    expect(screen.getByRole('link', { name: 'Updates' })).toHaveAttribute('href', '/email');
    expect(screen.getByRole('link', { name: 'My' })).toHaveAttribute('href', '/my');
    await user.keyboard('{Escape}');
    expect(burger).toHaveAttribute('aria-expanded', 'false');
  });

  it('remembers the last Fixtures filters on the section link after leaving the page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/football/fixtures?league=E1']}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route path="football/fixtures" element={<a href="#x">fixtures page</a>} />
            <Route path="football/table" element={<div>table page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(within(row()!).getByRole('link', { name: 'Fixtures & Results' })).toHaveAttribute('href', '/football/fixtures?league=E1');
    await user.click(within(row()!).getByRole('link', { name: 'League Table' }));
    expect(screen.getByText('table page')).toBeInTheDocument();
    expect(within(row()!).getByRole('link', { name: 'Fixtures & Results' })).toHaveAttribute('href', '/football/fixtures?league=E1');
  });
});
