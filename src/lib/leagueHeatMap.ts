// Fixture heat map for football leagues (src/pages/football/LeagueHeatMapPage.tsx):
// the path and the leagues it covers, kept apart so league pages can link to it
// without loading the page.

export const LEAGUE_HEAT_MAP_PATH = '/football/fixture-heat-map';

/** Leagues with upcoming rounds and predicted goals, in league order (top
 * division first, as on every other league list); the first is the default. */
export const HEAT_MAP_LEAGUES = [
  { slug: 'premier-league', code: 'E0', name: 'Premier League' },
  { slug: 'championship', code: 'E1', name: 'Championship' },
  { slug: 'league-one', code: 'E2', name: 'League One' },
  { slug: 'league-two', code: 'E3', name: 'League Two' },
  { slug: 'scottish-premiership', code: 'SC0', name: 'Scottish Premiership' },
  { slug: 'serie-a', code: 'I1', name: 'Serie A' },
] as const;
