import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import StagePage from '../pages/StagePage';
import { THEMES } from '../lib/journey';

function renderStage(themeKey: 'football' | 'fpl', stage: string) {
  const base = THEMES[themeKey].hubPath;
  return render(
    <MemoryRouter initialEntries={[`${base}/${stage}`]}>
      <Routes>
        <Route path={`${base}/:stage`} element={<StagePage themeKey={themeKey} />} />
        <Route path={base} element={<p>section home</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('StagePage', () => {
  // Retired 11 Dec 2026: the section home lists the same pages.
  it('sends a stage address to the section home', () => {
    renderStage('football', 'discover');
    expect(screen.getByText('section home')).toBeInTheDocument();
    renderStage('fpl', 'predict');
    expect(screen.getAllByText('section home').length).toBe(2);
  });

  it('no longer offers the removed stages', () => {
    renderStage('football', 'validate');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows a not-found state for an unknown stage', () => {
    renderStage('football', 'nonsense');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    // A soft 404 must not be indexed (audit S-05).
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
  });
});
