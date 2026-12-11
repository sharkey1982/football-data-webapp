// ============================================================================
// src/lib/journey.ts
//
// Single source of truth for the site's structure: five themes (Football,
// Fantasy Premier League, NFL, Tennis, International), each a hub with its
// stages.
//
// Everything that needs to know "what is this page, and where does it
// sit" reads from here -- the hub pages, the stage landing pages, and
// the back-links between them. Previously that knowledge was spread
// across the nav config, each hub's own STAGES array and the page
// components themselves, which is how they drifted (the nav said
// "Browse" while the hub said something else, and the back-to-hub link
// derived the theme from nav labels).
//
// Adding a page means adding one entry here.
// ============================================================================

export type StageKey = 'discover' | 'predict';
export type ThemeKey = 'football' | 'fpl' | 'nfl' | 'tennis' | 'international';

export type JourneyLink = {
  label: string;
  to: string;
  /** One line on the stage page -- why you'd open this, not what it is. */
  blurb?: string;
  /** Route-matching hints, used for nav highlighting. They live here
   * rather than in the nav because they describe where the page sits in
   * the route tree, which is exactly what this file is for -- and
   * keeping them here is what stops the nav needing its own parallel
   * list that can drift. */
  exact?: boolean;
  matchPrefix?: string | string[];
  excludePrefix?: string | string[];
};

export type JourneyStage = {
  key: StageKey;
  title: string;
  /** Deliberately short: this is all the hub box shows. The fuller
   * explanation belongs on the stage page. */
  tagline: string;
  intro: string;
  links: JourneyLink[];
  /** Set when the stage has no dedicated page of its own yet -- shown
   * plainly rather than pretending an interim link is the real thing. */
  note?: string;
};

export type JourneyTheme = {
  key: ThemeKey;
  title: string;
  eyebrow: string;
  hubPath: string;
  intro: string;
  stages: JourneyStage[];
  /** Newer section whose data can lag (Chris, 23 Oct 2026): a "Beta" chip
   * beside the menu heading and the hub title. */
  beta?: boolean;
};

// Menu labels are plain descriptions of the page (layout review, 21 Oct
// 2026): Price Changes, not Bullpit. A page keeps its own character in its
// title -- the Bullpit page is still headed Bullpit.
export const THEMES: Record<ThemeKey, JourneyTheme> = {
  football: {
    key: 'football',
    title: 'Football',
    eyebrow: 'FixtureShark \u00b7 Football',
    hubPath: '/football',
    intro: 'What actually happened, and what the model expects next.',
    stages: [
      {
        key: 'discover',
        title: 'Discover',
        tagline: 'Results, tables, teams, the archive.',
        intro:
          "Everything that has actually happened. Every match by division or by team, the full archive, and how the divisions compare. No model involved \u2014 just the record.",
        links: [
          { label: 'Fixtures & Results', to: '/football/fixtures', blurb: 'Every result, and our predicted score for every match to come, by division or team.', exact: true },
          { label: 'TV Guide', to: '/football/tv-guide', blurb: 'Every upcoming fixture with a confirmed UK broadcast, in order.' },
          { label: 'League Table', to: '/football/table', blurb: 'Standings computed from results, including point deductions.' },
          { label: 'Your Team', to: '/football/teams', blurb: 'One club at a time \u2014 form, history and head-to-head.', matchPrefix: ['/football/teams', '/football/teams'] },
          { label: 'Your Local Clubs', to: '/football/local-clubs', blurb: 'Put in your postcode: your nearest club at every level, Premier League to National League.' },
          { label: 'Table Positions', to: '/football/history', blurb: 'How far the table still moves, where teams in any position finished, and this season against every champion.', matchPrefix: ['/football/history'], excludePrefix: ['/football/history/trends', '/football/history/scorelines'] },
          { label: 'Historic Trends', to: '/football/history/trends', blurb: 'Goals, home advantage, draws and title thresholds, season by season since 1992/93.', matchPrefix: ['/football/history/trends'] },
          { label: 'Scorelines', to: '/football/history/scorelines', blurb: 'How often every scoreline happens, by league, era or club.', matchPrefix: ['/football/history/scorelines'] },
          { label: 'Past seasons', to: '/football/leagues', blurb: 'Every final table since 1992/93, with champions, promotions and relegations.', matchPrefix: ['/football/leagues'], excludePrefix: '/football/leagues-compared' },
          { label: 'Record Book', to: '/football/records', blurb: 'Most points, longest runs and biggest wins, league by league.', matchPrefix: ['/football/records'] },
          { label: 'League Insights', to: '/football/leagues-compared', blurb: 'All five English divisions on one axis \u2014 goals, home advantage, cards.' },
          { label: 'Country Insights', to: '/football/countries-compared', blurb: 'Every country\u2019s top flight on one axis \u2014 goals, home advantage, cards.' },
          { label: 'Market Efficiency', to: '/football/market-efficiency', blurb: 'Where the betting market is priced sharply \u2014 and where it isn\u2019t.' },
          // Club finances, formerly their own top-level menu (Chris, 4 Oct 2026:
          // fold The Boardroom into Football > Discover, keeping the name).
          { label: 'The Boardroom', to: '/football/finance', blurb: 'Every club\u2019s finances from its statutory accounts \u2014 revenue, wages, profit and cash.', matchPrefix: ['/football/finance'], excludePrefix: ['/football/finance/compare', '/football/finance/promotion-relegation'] },
          { label: 'Compare Club Finances', to: '/football/finance/compare', blurb: 'Clubs side by side on revenue, wages, profit and debt.' },
          { label: 'Promotion & Relegation Money', to: '/football/finance/promotion-relegation', blurb: 'What going up or down did to clubs\u2019 revenue, wages and profit.' },
          { label: 'Raw Data', to: '/football/results-data', blurb: 'The full match archive, filterable and exportable.' },
        ],
      },
      {
        key: 'predict',
        title: 'Predict',
        tagline: 'Scorelines, ratings, and how well they hold up.',
        intro:
          "Forecasts from a Dixon-Coles model fitted on real results \u2014 and an honest account of how accurate they've been. A prediction is only worth reading next to its track record.",
        links: [
          { label: 'Fixture Heat Map', to: '/football/fixture-heat-map', blurb: 'Which teams have the kindest run of fixtures, from the Premier League to League Two.' },
          { label: 'Team Strength', to: '/football/team-strength', blurb: 'Every club\u2019s attack and defence rating, with projected against actual.' },
          { label: 'Head to Heads', to: '/football/head-to-head', blurb: 'Pick any two teams for a full head-to-head and prediction.' },
          // One entry for the three track-record pages, which share a tab bar (11 Dec 2026 site tidy).
          { label: 'Model Track Record', to: '/football/model-accuracy', blurb: 'How accurate the predictions have been, against the betting market, and what they would have returned.', matchPrefix: ['/football/model-accuracy', '/football/model-scorecard', '/football/model-returns'] },
        ],
      },
    ],
  },
  fpl: {
    key: 'fpl',
    title: 'Fantasy Premier League',
    eyebrow: 'FixtureShark \u00b7 Fantasy Premier League',
    hubPath: '/fpl',
    intro: 'What has happened in the game, and who the model expects to score next.',
    stages: [
      {
        key: 'discover',
        title: 'Discover',
        tagline: 'Results, prices, ownership, rules.',
        intro:
          'What has actually happened: real gameweek returns, what players cost, who owns them, and exactly how points are earned. No projections here.',
        links: [
          { label: 'Player Scout', to: '/fpl/player-scout', blurb: 'Any player\u2019s season-by-season record \u2014 points, price and form.' },
          // The gameweek as it happens, for any team by FPL ID (Chris, 11 Oct
          // 2026): what is happening now, so it leads Discover's results.
          { label: 'FPL Live', to: '/fpl/live', blurb: 'Your gameweek score as it happens: live bonus, auto-subs and the points still to come.' },
          // The weekly log (Chris, 12 Oct 2026): reflection Tuesday, preview
          // Thursday. '/fpl/gameweek/202' matches the season pages
          // (/fpl/gameweek/2026-27/...) but not /fpl/gameweek/:matchweek.
          { label: 'Gameweek Log', to: '/fpl/gameweek', blurb: 'A reflection every Tuesday and a preview every Thursday.', matchPrefix: ['/fpl/gameweek/202'] },
          { label: 'Team of the Week', to: '/fpl/team-of-the-week', blurb: 'The best XI of each gameweek, who else scored, and how the model fared.', matchPrefix: ['/fpl/team-of-the-week', '/fpl/actual-matches'] },
          { label: 'Squad of the Season', to: '/fpl/optimal-squad-so-far', blurb: 'The best possible squad with hindsight \u2014 how close the model got.' },
          { label: 'Most-Owned Squad', to: '/fpl/most-owned', blurb: 'The template: the 15 most-owned players that make a legal squad, its XI and weak spots.' },
          { label: 'Value for Money', to: '/fpl/value', blurb: 'Who has actually returned the most for what they cost.' },
          { label: 'Gameweek News', to: '/fpl/in-the-papers', blurb: 'The gameweek\u2019s price moves, injuries and ownership swings, plus the seven-day transfer window.' },
          { label: 'Set-Piece Takers', to: '/fpl/set-pieces', blurb: 'Penalty, free-kick and corner duty for every club, ranked.' },
          { label: 'Formations', to: '/fpl/formations', blurb: 'Where goals and assists come from, by pitch position and shape.' },
          { label: 'Injuries', to: '/fpl/injuries', blurb: 'Who\u2019s out, and how many fixtures each absence actually costs.' },
          { label: 'FPL email', to: '/email', blurb: 'Your team before every deadline, plus late injury news 6 hours before it.' },
          // Hindsight, not forecast -- what the best squad WAS. That's a
          // record of what happened, so it belongs in Discover.
          { label: 'Set-and-Forget XI', to: '/fpl/season-xi', blurb: 'The best XI of 2025/26 you could have picked in August and never touched.' },
          // Analysis of what happened, answering one manager question each
          // (Chris, 7 Oct 2026: questions people ask on Reddit).
          { label: 'Articles', to: '/fpl/articles', blurb: 'Captaincy and strategy questions, answered from four seasons of data.', matchPrefix: ['/fpl/articles'] },
          { label: 'Scoring Rules', to: '/fpl/scoring-rules', blurb: 'Exactly how every point is earned.' },
        ],
      },
      {
        key: 'predict',
        title: 'Predict',
        tagline: 'Projections, squads, and how they scored.',
        intro:
          "Projected points for every player \u2014 form, fixtures and set-piece duty \u2014 an optimiser that picks the best XV under budget, and what the projections actually returned.",
        links: [
          // Player Projections first: the per-player number is what most
          // people arrive for, and the fixture-level view is a way of
          // slicing it rather than the other way round.
          { label: 'Player Projections', to: '/fpl/player-points', blurb: 'Every player, sortable, across a gameweek range.' },
          { label: 'Match Projections', to: '/fpl/match-projections', blurb: 'Projected returns, gameweek by gameweek.', exact: true },
          // Fixture difficulty with cup and European games between gameweeks (Chris, 25 Oct 2026).
          { label: 'Fixtures', to: '/fpl/fixtures', blurb: 'Every side’s next gameweeks by expected goals, with cup games, rest days and a heat map with FPL’s difficulty ratings.' },
          // Next to the projections it compares: up to five players side by
          // side, minutes included (Chris, 9 Oct 2026).
          { label: 'Compare Players', to: '/fpl/compare', blurb: 'Up to five players side by side: points, xG, minutes and fixtures.' },
          // Also listed under Discover, where the week's results live: this
          // page is both a record of what happened and the honest check on
          // the projections above, so it belongs in each (Chris).
          { label: 'Model XI Accuracy', to: '/fpl/model-xi', blurb: 'How the eleven the model rated highest actually scored, week by week.' },
          // Line-ups sit with the projections because they ARE an input to
          // them: who starts, in what role, decides the minutes each
          // projection assumes. This is the read-only public page -- the
          // admin editing page (Tactical Roles) stays in Admin.
          { label: 'Starting Lineups', to: '/fpl/line-ups', blurb: 'The XI the model expects each club to start, by role and depth.' },
          // Minutes over the 10-gameweek horizon: who takes a place back as
          // injured players return (Chris, 5 Oct 2026).
          { label: 'Minutes Outlook', to: '/fpl/minutes', blurb: 'Who plays over the next 10 gameweeks, and who loses their place as injured players return.' },
          // Heat map before the optimiser: you check the fixtures before
          // you pick a squad, not after.
          { label: 'Price Changes', to: '/fpl/price-risk', blurb: 'Who FPL\u2019s own predictor expects to rise or fall in price tonight.' },
          { label: 'Rate My Team', to: '/fpl/rate-my-team', blurb: 'Enter your FPL ID: your squad against the model, and the transfers it rates most.' },
          { label: 'Optimiser', to: '/fpl/optimal-squad', blurb: 'The best squad the model can build under budget.', excludePrefix: '/fpl/optimal-squad-so-far' },
        ],
      },
    ],
  },
  // NFL (Oct 2026): the same structure, stage names and page names as
  // Football and Fantasy Premier League (Chris: "keep menu option naming
  // consistent", and 5 Oct: "keep the menu bars as consistent as possible
  // including ordering"). Discover holds what happened -- Football's
  // Discover pages first, in Football's order, then FPL's Discover pages in
  // FPL's order; Predict holds forecasts, FPL's Predict pages in FPL's order.
  // NFL-only pages sit beside the page they pair with (layoutPairs.ts).
  // src/__tests__/layoutPairs.test.ts checks the order.
  nfl: {
    key: 'nfl',
    title: 'NFL',
    beta: true,
    eyebrow: 'FixtureShark \u00b7 NFL',
    hubPath: '/nfl',
    intro: 'Every NFL result since 2002, how to watch in the UK, the player numbers for fantasy, and projected points for the next game.',
    stages: [
      {
        key: 'discover',
        title: 'Discover',
        tagline: 'Results, tables, teams, players, rules.',
        intro:
          'Everything that has actually happened in the NFL since 2002: every game, how to watch the next ones in the UK, the standings, each team\u2019s record, the story of every season, every player\u2019s fantasy numbers and how points are earned. No projections here.',
        links: [
          { label: 'Fixtures & Results', to: '/nfl/fixtures', blurb: 'Every game week by week, kick-offs in UK time, with the betting line.' },
          { label: 'TV Guide', to: '/nfl/tv-guide', blurb: 'How, when and where to watch every upcoming game in the UK.' },
          { label: 'League Table', to: '/nfl/table', blurb: 'This season\u2019s standings by division or across the league.' },
          { label: 'Your Team', to: '/nfl/teams', blurb: 'One team at a time \u2014 this season, every season since 2002, and its story.', matchPrefix: ['/nfl/teams'] },
          // Where Football has Your Local Clubs: finding a team to follow.
          { label: 'Pick My Team', to: '/nfl/pick-my-team', blurb: 'Four questions to find your NFL team, matched on real data.' },
          { label: 'Road Trips', to: '/nfl/road-trips', blurb: 'How far every team travels this season, on a map, with late UK kick-offs.' },
          { label: 'Past seasons', to: '/nfl/seasons', blurb: 'The story of every season since 2002: champions, upsets, streaks and records.', matchPrefix: ['/nfl/seasons'] },
          // FPL's Discover pages, in FPL's order (Player Scout first, Scoring Rules last).
          { label: 'Player Scout', to: '/nfl/players', blurb: 'Every QB, RB, WR, TE and kicker \u2014 points, usage, form and consistency.', matchPrefix: ['/nfl/players'] },
          { label: 'Scoring Rules', to: '/nfl/scoring-rules', blurb: 'Exactly how standard, half-PPR and PPR points are earned.' },
        ],
      },
      {
        key: 'predict',
        title: 'Predict',
        tagline: 'Projected points and matchups.',
        intro:
          'Projected fantasy points for every player\u2019s next game \u2014 recent scoring, the betting market\u2019s view of his team and the opponent \u2014 with how well the projections test, and which defences give up the most to each position.',
        links: [
          { label: 'Player Projections', to: '/nfl/player-projections', blurb: 'Every player\u2019s projected points for his next game, with the range, matchup and injury news.' },
          { label: 'Match Projections', to: '/nfl/match-projections', blurb: 'Each game as a fantasy match-up: the teams\u2019 inputs and key players side by side.', matchPrefix: ['/nfl/match-projections'] },
          // FPL's Minutes Outlook, renamed: the NFL counts snaps, not minutes (layoutPairs.ts).
          { label: 'Snap Outlook', to: '/nfl/snap-outlook', blurb: 'Who plays and how much: snap share game by game, the depth chart and the injury report.' },
          { label: 'Fixture Heat Map', to: '/nfl/fixture-heat-map', blurb: 'Which defences give up the most fantasy points to each position, and who faces them next.' },
        ],
      },
    ],
  },
  // Tennis (Oct 2026): ATP from 2000 and WTA from 2007, results only. Same page
  // names as Football and NFL where the job matches (Fixtures & Results, Your
  // Player ~ Your Team, Past seasons; Chris, 6 Oct: "Fixtures & Results" not
  // "Results"). One page per section with an ATP/WTA toggle (Chris, 4 Oct).
  // Grand Slams has its own page (6 Oct) and a "Grand Slams only" filter on
  // Fixtures & Results, Tournaments and Your Player. Menu order follows
  // Football's (Chris, 7 Oct): Fixtures & Results, TV Guide, the competition
  // pages (Tournaments ~ League Table), Your Player ~ Your Team, Past seasons;
  // Head to Heads sits under Predict, as Football's does.
  tennis: {
    key: 'tennis',
    title: 'Tennis',
    beta: true,
    eyebrow: 'FixtureShark \u00b7 Tennis',
    hubPath: '/tennis',
    intro: 'Every ATP result since 2000 and every WTA result since 2007: day by day, player by player and season by season.',
    stages: [
      {
        key: 'discover',
        title: 'Discover',
        tagline: 'Results, players, tournaments, TV.',
        intro:
          'Everything that has happened at tour level: every result with the rankings and the pre-match favourite, each player\u2019s record and titles, and the story of every season.',
        links: [
          { label: 'Fixtures & Results', to: '/tennis/results', blurb: 'Every match day by day, with rankings and the upsets, and the tournaments coming up.' },
          { label: 'TV Guide', to: '/tennis/tv-guide', blurb: 'Which tournaments are on this week and next, and the UK channel for each.' },
          { label: 'Tournaments', to: '/tennis/tournaments', blurb: 'Every tournament\u2019s champions and records, and each year\u2019s draw with the road to the final.', matchPrefix: ['/tennis/tournaments'] },
          { label: 'Grand Slams', to: '/tennis/grand-slams', blurb: 'The four majors together: the next Slam and its channel, champions by year and most Slam titles.' },
          { label: 'Your Player', to: '/tennis/players', blurb: 'Any player\u2019s record by season, surface and level, their titles and best wins.', matchPrefix: ['/tennis/players'] },
          { label: 'Past seasons', to: '/tennis/seasons', blurb: 'Grand Slam champions, title leaders and the title race for every season.', matchPrefix: ['/tennis/seasons'] },
        ],
      },
      {
        key: 'predict',
        title: 'Predict',
        tagline: 'Who wins, and why.',
        intro:
          'A surface-aware rating model for any two players, with its chance for each surface and its track record against the betting market.',
        links: [
          { label: 'Head to Heads', to: '/tennis/head-to-head', blurb: 'Any two players: their record against each other and who our model makes favourite on each surface.' },
        ],
      },
    ],
  },
  // International (Oct 2026): every men's full international since 1872, with
  // the World Cup, Euros and Nations League as tournaments. Page names match
  // Football's where the job matches (Fixtures & Results, Your Team).
  international: {
    key: 'international',
    title: 'International',
    eyebrow: 'FixtureShark \u00b7 International',
    hubPath: '/international',
    intro: 'Every men\u2019s international since 1872 and every women\u2019s since 1956: results and fixtures, every nation\u2019s record and rating, and every World Cup, continental championship and Nations League.',
    stages: [
      {
        key: 'discover',
        title: 'Discover',
        tagline: 'Results, fixtures, nations, tournaments.',
        intro:
          'Everything that has happened in international football: every game since 1872 with the favourite on the day, each nation\u2019s record, rating and tournament history, and every World Cup, continental championship and Nations League round by round, with how it all changed since 1872.',
        links: [
          { label: 'Fixtures & Results', to: '/international/fixtures', blurb: 'Every international day by day: the upsets, and each coming game\u2019s chances and likeliest score; filter to one nation.', matchPrefix: ['/international/fixtures', '/international/matches'] },
          { label: 'TV Guide', to: '/international/tv-guide', blurb: 'Coming internationals and how to watch them live in the UK: ITV, the BBC and Prime Video.' },
          { label: 'Tournaments', to: '/international/tournaments', blurb: 'Every World Cup, Euro, Copa Am\u00e9rica, AFCON, Asian Cup, Gold Cup and Nations League: brackets, groups and the race for titles.', matchPrefix: ['/international/tournaments'] },
          { label: 'Your Team', to: '/international/teams', blurb: 'Any nation\u2019s current squad, record, rating, tournament history and head-to-heads.', matchPrefix: ['/international/teams'] },
          { label: 'Club Call-ups', to: '/international/clubs', blurb: 'Which clubs and leagues supply the most internationals, how many of each squad play abroad, and how strong their clubs are.' },
          { label: 'Through Time', to: '/international/history', blurb: 'The world\u2019s top ten year by year since 1872, every world number one, and the biggest tournament upsets.' },
        ],
      },
    ],
  },
};

/** Where a stage heading links. The separate stage pages (/football/discover
 * and so on) repeated the section home's list, so since the 11 Dec 2026 site
 * tidy they redirect to the section home, and stage headings link there. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function stagePath(theme: JourneyTheme, _stage?: JourneyStage): string {
  return theme.hubPath;
}

/** Every page in the header menu, in menu order (Football, Fantasy, NFL, Tennis, International). */
export function menuOrder(): string[] {
  return Object.values(THEMES).flatMap((t) => t.stages.flatMap((s) => s.links.map((l) => l.to)));
}

/** Pages reached from a question but not themselves in the menu. */
const MENU_ALIASES: [string, string][] = [['/football/matches/', '/football/fixtures']];

/** A path's position in the menu: exact, via an alias, or the longest menu
 *  path it sits under (e.g. /fpl/team-of-the-week/gw5). Unknown: last. */
export function menuIndex(path: string, order: string[] = menuOrder()): number {
  const clean = path.split(/[?#]/)[0];
  const alias = MENU_ALIASES.find(([from]) => clean.startsWith(from));
  const target = alias ? alias[1] : clean;
  const exact = order.indexOf(target);
  if (exact >= 0) return exact;
  let best = -1, len = 0;
  order.forEach((p, i) => { if (p !== '/' && (target === p || target.startsWith(p + '/')) && p.length > len) { best = i; len = p.length; } });
  return best >= 0 ? best : Number.MAX_SAFE_INTEGER;
}

// ---- Hub page groups (layout review, 21 Oct 2026) ---------------------------
// The Club and FPL home pages list every page in a few groups named for what
// people come to do, not Discover / Predict. Paths only: labels and blurbs
// still come from the stage links above, so a page is named in one place.
// src/__tests__/hubGroups.test.ts checks every menu page is in exactly one
// group, so a new page can't go missing from its hub.

export type HubGroup = { name: string; paths: string[] };

export const HUB_GROUPS: Partial<Record<ThemeKey, HubGroup[]>> = {
  football: [
    { name: 'This week', paths: ['/football/fixtures', '/football/fixture-heat-map', '/football/tv-guide'] },
    { name: 'Teams & tables', paths: ['/football/table', '/football/teams', '/football/head-to-head', '/football/local-clubs'] },
    { name: 'History', paths: ['/football/leagues', '/football/records', '/football/history/trends', '/football/history/scorelines', '/football/history'] },
    { name: 'Insights & model', paths: ['/football/team-strength', '/football/model-accuracy', '/football/leagues-compared', '/football/countries-compared', '/football/market-efficiency'] },
    { name: 'Money & data', paths: ['/football/finance', '/football/finance/compare', '/football/finance/promotion-relegation', '/football/results-data'] },
  ],
  fpl: [
    { name: 'This week', paths: ['/fpl/live', '/fpl/gameweek', '/fpl/team-of-the-week', '/fpl/in-the-papers', '/fpl/most-owned', '/fpl/price-risk', '/fpl/injuries', '/email'] },
    { name: 'Players', paths: ['/fpl/player-points', '/fpl/player-scout', '/fpl/compare', '/fpl/value', '/fpl/set-pieces', '/fpl/minutes', '/fpl/line-ups'] },
    { name: 'Plan my team', paths: ['/fpl/rate-my-team', '/fpl/optimal-squad', '/fpl/fixtures', '/fpl/match-projections'] },
    { name: 'History', paths: ['/fpl/optimal-squad-so-far', '/fpl/season-xi', '/fpl/articles'] },
    { name: 'Insights & model', paths: ['/fpl/formations', '/fpl/model-xi', '/fpl/scoring-rules'] },
  ],
};

/** A theme's hub groups with each path resolved to its menu link. */
export function hubGroups(key: ThemeKey): { name: string; links: JourneyLink[] }[] {
  const links = new Map(THEMES[key].stages.flatMap((s) => s.links).map((l) => [l.to, l]));
  return (HUB_GROUPS[key] ?? []).map((g) => ({
    name: g.name,
    links: g.paths.map((p) => links.get(p)).filter((l): l is JourneyLink => l != null),
  }));
}
