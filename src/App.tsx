import { AuthProvider } from './lib/auth';
import { Suspense, lazy, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import CanonicalPathRedirect from './components/CanonicalPathRedirect';
import AppLayout from './components/AppLayout';

// Every page is lazy-loaded rather than bundled into one upfront chunk --
// requested directly, after confirming this app had a single 1.1MB JS
// bundle (300kB gzipped) with zero code-splitting: every visit downloaded
// and parsed all 20 pages' worth of code (recharts, every FPL admin page,
// every tactical-roles/optimizer page) regardless of which single page was
// actually being used, which matters concretely given this is used on
// mobile. AppLayout itself (the nav shell) stays a normal, eager import --
// it's needed immediately on every route, so lazy-loading it would only
// add a round trip with no benefit.
const InThePapersPage = lazy(() => import('./pages/fpl/InThePapersPage'));
const TeamFinancePage = lazy(() => import('./pages/football/TeamFinancePage'));
const FinanceComparePage = lazy(() => import('./pages/FinanceComparePage'));
const FinanceMovesPage = lazy(() => import('./pages/FinanceMovesPage'));
const AffiliateDisclosurePage = lazy(() => import('./pages/AffiliateDisclosurePage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const EmailConfirmPage = lazy(() => import('./pages/email/EmailPages').then((m) => ({ default: m.EmailConfirmPage })));
const EmailUnsubscribePage = lazy(() => import('./pages/email/EmailPages').then((m) => ({ default: m.EmailUnsubscribePage })));
const EmailManagePage = lazy(() => import('./pages/email/EmailPages').then((m) => ({ default: m.EmailManagePage })));
const EmailLandingPage = lazy(() => import('./pages/email/EmailLandingPage'));
const TvGuidePage = lazy(() => import('./pages/football/TvGuidePage'));
const TodayPage = lazy(() => import('./pages/TodayPage'));
const AskPage = lazy(() => import('./pages/AskPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const FinanceIndexPage = lazy(() => import('./pages/FinanceIndexPage'));
const TeamExplorer = lazy(() => import('./pages/TeamExplorer'));
const MatchPreview = lazy(() => import('./pages/MatchPreview'));
const GameweekBrowser = lazy(() => import('./pages/GameweekBrowser'));
const Landing = lazy(() => import('./pages/Landing'));
const MyPreferences = lazy(() => import('./pages/MyPreferences'));
const FootballHub = lazy(() => import('./pages/FootballHub'));
const FplHub = lazy(() => import('./pages/FplHub'));
const PlayerPage = lazy(() => import('./pages/fpl/PlayerPage'));
const MatchPage = lazy(() => import('./pages/football/MatchPage'));
const TeamPage = lazy(() => import('./pages/football/TeamPage'));
const StagePage = lazy(() => import('./pages/StagePage'));
const CrossLeaguePage = lazy(() => import('./pages/football/CrossLeaguePage'));
const HistoryHubPage = lazy(() => import('./pages/football/HistoryHubPage'));
const WhatHappenedNextPage = lazy(() => import('./pages/football/WhatHappenedNextPage'));
const HistoricPacePage = lazy(() => import('./pages/football/HistoricPacePage'));
const LeaguesPage = lazy(() => import('./pages/football/LeaguesPage'));
const LeagueIndexPage = lazy(() => import('./pages/football/LeagueIndexPage'));
const LeagueHeatMapPage = lazy(() => import('./pages/football/LeagueHeatMapPage'));
const LeagueSeasonPage = lazy(() => import('./pages/football/LeagueSeasonPage'));
const ClubSeasonPage = lazy(() => import('./pages/football/ClubSeasonPage'));
const RecordsPage = lazy(() => import('./pages/football/RecordsPage'));
const TrendsPage = lazy(() => import('./pages/football/TrendsPage'));
const ScorelinesPage = lazy(() => import('./pages/football/ScorelinesPage'));
const CountryInsightsPage = lazy(() => import('./pages/football/CountryInsightsPage'));
const MarketEfficiencyPage = lazy(() => import('./pages/football/MarketEfficiencyPage'));
const PriceRiskPage = lazy(() => import('./pages/fpl/PriceRiskPage'));
const SeasonXiPage = lazy(() => import('./pages/fpl/SeasonXiPage'));
const PlayerScoutPage = lazy(() => import('./pages/fpl/PlayerScoutPage'));
const PlayerRecordPage = lazy(() => import('./pages/fpl/PlayerRecordPage'));
const ModelAccuracyPage = lazy(() => import('./pages/football/ModelAccuracyPage'));
const ModelReturnsPage = lazy(() => import('./pages/football/ModelReturnsPage'));
const ModelScorecardPage = lazy(() => import('./pages/football/ModelScorecardPage'));
const ModelChangesPage = lazy(() => import('./pages/admin/ModelChangesPage'));
const AiLabPage = lazy(() => import('./pages/admin/AiLabPage'));
const AskFixtureSharkPage = lazy(() => import('./pages/admin/AskFixtureSharkPage'));
const FanTeamPage = lazy(() => import('./pages/admin/FanTeamPage'));
const LastManStandingPage = lazy(() => import('./pages/admin/LastManStandingPage'));
const SharkFantasyPage = lazy(() => import('./pages/sharkfantasy/SharkFantasyPage'));
const LineupComparePage = lazy(() => import('./pages/admin/LineupComparePage'));
const TeamSheetsPage = lazy(() => import('./pages/admin/TeamSheetsPage'));
const SiteTrafficPage = lazy(() => import('./pages/admin/SiteTrafficPage'));
const EmailAdminPage = lazy(() => import('./pages/admin/EmailAdminPage'));
const AskLogPage = lazy(() => import('./pages/admin/AskLogPage'));
const AdminHomePage = lazy(() => import('./pages/admin/AdminHomePage'));
const GameweekPostsPage = lazy(() => import('./pages/admin/GameweekPostsPage'));
const SocialPage = lazy(() => import('./pages/admin/SocialPage'));
const SetPiecesPage = lazy(() => import('./pages/fpl/SetPiecesPage'));
const InjuriesPage = lazy(() => import('./pages/fpl/InjuriesPage'));
const MostOwnedSquadPage = lazy(() => import('./pages/fpl/MostOwnedSquadPage'));
const ValuePage = lazy(() => import('./pages/fpl/ValuePage'));
const TeamOfTheWeekPage = lazy(() => import('./pages/fpl/TeamOfTheWeekPage'));
const ModelXiAccuracyPage = lazy(() => import('./pages/fpl/ModelXiAccuracyPage'));
const FormationsPage = lazy(() => import('./pages/fpl/FormationsPage'));
const Login = lazy(() => import('./pages/Login'));
const LeagueTable = lazy(() => import('./pages/LeagueTable'));
const FixtureChangesPage = lazy(() => import('./pages/FixtureChangesPage'));
const TeamStrengthPage = lazy(() => import('./pages/TeamStrengthPage'));
const ResultsData = lazy(() => import('./pages/ResultsData'));
const SourceData = lazy(() => import('./pages/SourceData'));
// Lazy (18 Oct 2026): a static import put the whole International data layer
// (intlApi + intlStats, ~55 KB of source) into the entry bundle of every page.
const IntlGenderScope = lazy(() => import('./components/intl/IntlGenderScope'));
const DataHealth = lazy(() => import('./pages/DataHealth'));
const DataFlow = lazy(() => import('./pages/DataFlow'));
const FplFixturesList = lazy(() => import('./pages/fpl/FplFixturesList'));
const GameweekPage = lazy(() => import('./pages/fpl/GameweekPage'));
const GameweekHubPage = lazy(() => import('./pages/fpl/GameweekHubPage'));
const GameweekReportPage = lazy(() => import('./pages/fpl/GameweekReportPage'));
const FixtureProjectionPage = lazy(() => import('./pages/fpl/FixtureProjectionPage'));
const OptimalSquadPage = lazy(() => import('./pages/fpl/OptimalSquadPage'));
const SquadCheckPage = lazy(() => import('./pages/fpl/SquadCheckPage'));
const FplLivePage = lazy(() => import('./pages/fpl/FplLivePage'));
// Squad Check was renamed Rate My Team (30 Sep 2026); keep ?id= on old links.
/** Client-side twin of a netlify.toml 301 for a merged page: keeps the
 * query string (league, season, team filters) on the way. */
function RedirectKeepQuery({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}
function FinanceRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={`/football${pathname}${search}`} replace />;
}
function SquadCheckRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/fpl/rate-my-team${search}`} replace />;
}
const HindsightOptimalSquadPage = lazy(() => import('./pages/fpl/HindsightOptimalSquadPage'));
const PlayerProjectionsTablePage = lazy(() => import('./pages/fpl/PlayerProjectionsTablePage'));
const FplFixturesPage = lazy(() => import('./pages/fpl/FplFixturesPage'));
const ScoringRulesPage = lazy(() => import('./pages/fpl/ScoringRulesPage'));
const FplArticlesPage = lazy(() => import('./pages/fpl/ArticlesPage'));
const CaptainTopPickArticle = lazy(() => import('./pages/fpl/articles/CaptainTopPickArticle'));
const HaalandCaptainArticle = lazy(() => import('./pages/fpl/articles/HaalandCaptainArticle'));
const CaptainPairsArticle = lazy(() => import('./pages/fpl/articles/CaptainPairsArticle'));
const DecisionHorizonsArticle = lazy(() => import('./pages/fpl/articles/DecisionHorizonsArticle'));
const XgOrFdrArticle = lazy(() => import('./pages/fpl/articles/XgOrFdrArticle'));
const ActualMatchesPage = lazy(() => import('./pages/fpl/ActualMatchesPage'));
const ActualMatchDetailPage = lazy(() => import('./pages/fpl/ActualMatchDetailPage'));
const TacticalRolesAdminPage = lazy(() => import('./pages/fpl/TacticalRolesAdminPage'));
const MinutesOutlookPage = lazy(() => import('./pages/fpl/MinutesOutlookPage'));
const ComparePlayersPage = lazy(() => import('./pages/fpl/ComparePlayersPage'));
const NflHub = lazy(() => import('./pages/nfl/NflHub'));
const NflFixturesPage = lazy(() => import('./pages/nfl/NflFixturesPage'));
const NflTvGuidePage = lazy(() => import('./pages/nfl/NflTvGuidePage'));
const NflTablePage = lazy(() => import('./pages/nfl/NflTablePage'));
const NflTeamsPage = lazy(() => import('./pages/nfl/NflTeamsPage'));
const NflTeamPage = lazy(() => import('./pages/nfl/NflTeamPage'));
const NflGamePage = lazy(() => import('./pages/nfl/NflGamePage'));
const NflRoadTripsPage = lazy(() => import('./pages/nfl/NflRoadTripsPage'));
const LocalClubsPage = lazy(() => import('./pages/football/LocalClubsPage'));
const NflPickMyTeamPage = lazy(() => import('./pages/nfl/NflPickMyTeamPage'));
const NflSeasonsPage = lazy(() => import('./pages/nfl/NflSeasonsPage'));
const NflSeasonPage = lazy(() => import('./pages/nfl/NflSeasonPage'));
const NflPlayersPage = lazy(() => import('./pages/nfl/NflPlayersPage'));
const NflProjectionsPage = lazy(() => import('./pages/nfl/NflProjectionsPage'));
const NflMatchProjectionsPage = lazy(() => import('./pages/nfl/NflMatchProjectionsPage'));
const NflSnapOutlookPage = lazy(() => import('./pages/nfl/NflSnapOutlookPage'));
const NflPlayerPage = lazy(() => import('./pages/nfl/NflPlayerPage'));
const NflHeatMapPage = lazy(() => import('./pages/nfl/NflHeatMapPage'));
const NflScoringRulesPage = lazy(() => import('./pages/nfl/NflScoringRulesPage'));
const TennisHub = lazy(() => import('./pages/tennis/TennisHub'));
const TennisResultsPage = lazy(() => import('./pages/tennis/TennisResultsPage'));
const TennisPlayersPage = lazy(() => import('./pages/tennis/TennisPlayersPage'));
const TennisPlayerPage = lazy(() => import('./pages/tennis/TennisPlayerPage'));
const TennisSeasonsPage = lazy(() => import('./pages/tennis/TennisSeasonsPage'));
const TennisSeasonPage = lazy(() => import('./pages/tennis/TennisSeasonPage'));
const TennisTournamentsPage = lazy(() => import('./pages/tennis/TennisTournamentsPage'));
const TennisTournamentPage = lazy(() => import('./pages/tennis/TennisTournamentPage'));
const TennisEditionPage = lazy(() => import('./pages/tennis/TennisEditionPage'));
const TennisTvGuidePage = lazy(() => import('./pages/tennis/TennisTvGuidePage'));
const TennisH2HPage = lazy(() => import('./pages/tennis/TennisH2HPage'));
const TennisSlamsPage = lazy(() => import('./pages/tennis/TennisSlamsPage'));
const IntlHub = lazy(() => import('./pages/international/IntlHub'));
const IntlFixturesPage = lazy(() => import('./pages/international/IntlFixturesPage'));
const IntlTeamsPage = lazy(() => import('./pages/international/IntlTeamsPage'));
const IntlTeamPage = lazy(() => import('./pages/international/IntlTeamPage'));
const IntlTournamentsPage = lazy(() => import('./pages/international/IntlTournamentsPage'));
const IntlHistoryPage = lazy(() => import('./pages/international/IntlHistoryPage'));
const IntlClubsPage = lazy(() => import('./pages/international/IntlClubsPage'));
const IntlMatchPage = lazy(() => import('./pages/international/IntlMatchPage'));
const IntlEditionPage = lazy(() => import('./pages/international/IntlEditionPage'));
const IntlTvGuidePage = lazy(() => import('./pages/international/IntlTvGuidePage'));
const IntlWomenHub = lazy(() => import('./pages/international/IntlWomenHub'));

/** The International pages for one side. Women's has no Discover stage: its hub lists the pages. */
function intlRoutes(gender: 'men' | 'women') {
  const base = gender === 'women' ? 'international/women' : 'international';
  const pages: [string, ReactNode][] = [
    ['', gender === 'women' ? <IntlWomenHub /> : <IntlHub />],
    ['/football/fixtures', <IntlFixturesPage />],
    ['/football/teams', <IntlTeamsPage />],
    ['/football/teams/:slug', <IntlTeamPage />],
    ['/tournaments', <IntlTournamentsPage />],
    ['/tournaments/:competition', <IntlTournamentsPage />],
    ['/tournaments/:competition/:label', <IntlEditionPage />],
    ['/matches/:slug', <IntlMatchPage />],
    ['/clubs', <IntlClubsPage />],
    ['/history', <IntlHistoryPage />],
    ['/football/tv-guide', <IntlTvGuidePage />],
  ];
  return pages.map(([sub, el]) => (
    <Route
      key={`${gender}${sub}`}
      path={`${base}${sub}`}
      element={
        <Suspense fallback={<RouteFallback />}>
          <IntlGenderScope key={gender} gender={gender}>
            <Suspense fallback={<RouteFallback />}>{el}</Suspense>
          </IntlGenderScope>
        </Suspense>
      }
    />
  ));
}
// The NFL section's first URLs (4 Oct 2026), moved the same day to match
// Football's structure; netlify.toml 301s them too.
function NflOldStandingsRedirect() {
  const { pathname } = useLocation();
  const season = pathname.split('/')[3];
  return <Navigate to={season ? `/nfl/seasons/${season}` : '/nfl/table'} replace />;
}

/** Matches this app's existing "Loading..." convention (font-mono,
 * text-ink-500) used throughout individual pages' own data-loading
 * states, so a route-level load looks like the same kind of wait rather
 * than a visually distinct one. */
function RouteFallback() {
  return <p className="text-ink-500 font-mono text-sm px-1 py-4">{'Loading\u2026'}</p>;
}

export default function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <CanonicalPathRedirect>
      <Routes>
        <Route element={<AppLayout />}>
          <Route
            index
            element={
              <Suspense fallback={<RouteFallback />}>
                <Landing />
              </Suspense>
            }
          />
          <Route
            path="today"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TodayPage />
              </Suspense>
            }
          />
          <Route
            path="ask"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AskPage />
              </Suspense>
            }
          />
          <Route
            path="football"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FootballHub />
              </Suspense>
            }
          />
          <Route
            path="football/market-efficiency"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MarketEfficiencyPage />
              </Suspense>
            }
          />
          <Route
            path="football/countries-compared"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CountryInsightsPage />
              </Suspense>
            }
          />
          <Route
            path="football/leagues-compared"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CrossLeaguePage />
              </Suspense>
            }
          />
          <Route
            path="football/history"
            element={
              <Suspense fallback={<RouteFallback />}>
                <HistoryHubPage />
              </Suspense>
            }
          />
          <Route
            path="football/history/what-happened-next"
            element={
              <Suspense fallback={<RouteFallback />}>
                <WhatHappenedNextPage />
              </Suspense>
            }
          />
          <Route
            path="football/history/pace"
            element={
              <Suspense fallback={<RouteFallback />}>
                <HistoricPacePage />
              </Suspense>
            }
          />
          <Route
            path="football/fixture-heat-map"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LeagueHeatMapPage />
              </Suspense>
            }
          />
          <Route
            path="football/leagues"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LeaguesPage />
              </Suspense>
            }
          />
          <Route
            path="football/leagues/:league"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LeagueIndexPage />
              </Suspense>
            }
          />
          <Route
            path="football/leagues/:league/:season"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LeagueSeasonPage />
              </Suspense>
            }
          />
          <Route
            path="football/records"
            element={
              <Suspense fallback={<RouteFallback />}>
                <RecordsPage />
              </Suspense>
            }
          />
          <Route
            path="football/records/:league"
            element={
              <Suspense fallback={<RouteFallback />}>
                <RecordsPage />
              </Suspense>
            }
          />
          <Route
            path="football/history/trends"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TrendsPage />
              </Suspense>
            }
          />
          <Route
            path="football/history/trends/:league"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TrendsPage />
              </Suspense>
            }
          />
          <Route
            path="football/history/scorelines"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ScorelinesPage />
              </Suspense>
            }
          />
          <Route
            path="football/:stage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <StagePage themeKey="football" />
              </Suspense>
            }
          />
          {/* The FPL home moved from /fpl/start to /fpl (11 Dec 2026 site tidy). */}
          {/* Old root football addresses (11 Dec 2026 site tidy); netlify.toml 301s them too. */}
          <Route path="fixtures" element={<RedirectKeepQuery to="/football/fixtures" />} />
          <Route path="fixtures/changes" element={<RedirectKeepQuery to="/football/fixtures/changes" />} />
          <Route path="table" element={<RedirectKeepQuery to="/football/table" />} />
          <Route path="teams" element={<RedirectKeepQuery to="/football/teams" />} />
          <Route path="tv-guide" element={<RedirectKeepQuery to="/football/tv-guide" />} />
          <Route path="team-strength" element={<RedirectKeepQuery to="/football/team-strength" />} />
          <Route path="preview" element={<RedirectKeepQuery to="/football/head-to-head" />} />
          <Route path="results-data" element={<RedirectKeepQuery to="/football/results-data" />} />
          <Route path="finance" element={<RedirectKeepQuery to="/football/finance" />} />
          <Route path="finance/*" element={<FinanceRedirect />} />
          <Route path="fpl/start" element={<Navigate to="/fpl" replace />} />
          <Route
            path="fpl/start/:stage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <StagePage themeKey="fpl" />
              </Suspense>
            }
          />
          <Route
            path="fpl"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FplHub />
              </Suspense>
            }
          />
          <Route
            path="football/teams"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamExplorer />
              </Suspense>
            }
          />
          <Route
            path="football/local-clubs"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LocalClubsPage />
              </Suspense>
            }
          />
          <Route
            path="football/teams/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamPage />
              </Suspense>
            }
          />
          {/* Club finances. Deliberately NOT /football/finance: that would be
              captured by the football/:stage journey route. */}
          <Route
            path="football/teams/:slug/finances"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamFinancePage />
              </Suspense>
            }
          />
          <Route
            path="football/teams/:slug/:season"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ClubSeasonPage />
              </Suspense>
            }
          />
          <Route
            path="football/finance/promotion-relegation"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FinanceMovesPage />
              </Suspense>
            }
          />
          <Route
            path="football/finance/compare"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FinanceComparePage />
              </Suspense>
            }
          />
          <Route
            path="football/finance"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FinanceIndexPage />
              </Suspense>
            }
          />
          <Route path="football/projections" element={<RedirectKeepQuery to="/football/fixtures" />} />
          <Route
            path="my"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MyPreferences />
              </Suspense>
            }
          />
          <Route
            path="football/tv-guide"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TvGuidePage />
              </Suspense>
            }
          />
          <Route
            path="affiliate-disclosure"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AffiliateDisclosurePage />
              </Suspense>
            }
          />
          <Route
            path="privacy"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PrivacyPage />
              </Suspense>
            }
          />
          <Route
            path="email"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EmailLandingPage />
              </Suspense>
            }
          />
          <Route
            path="email/confirm"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EmailConfirmPage />
              </Suspense>
            }
          />
          <Route
            path="email/unsubscribe"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EmailUnsubscribePage />
              </Suspense>
            }
          />
          <Route
            path="email/manage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EmailManagePage />
              </Suspense>
            }
          />
          <Route
            path="football/fixtures"
            element={
              <Suspense fallback={<RouteFallback />}>
                <GameweekBrowser />
              </Suspense>
            }
          />
          <Route
            path="football/fixtures/changes"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FixtureChangesPage />
              </Suspense>
            }
          />
          <Route
            path="football/table"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LeagueTable />
              </Suspense>
            }
          />
          <Route
            path="football/team-strength"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamStrengthPage />
              </Suspense>
            }
          />
          <Route
            path="admin/model"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ModelChangesPage />
              </Suspense>
            }
          />
          <Route
            path="admin/ai-lab"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AiLabPage />
              </Suspense>
            }
          />
          <Route
            path="admin/ask"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AskFixtureSharkPage />
              </Suspense>
            }
          />
          <Route
            path="admin/fanteam"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FanTeamPage />
              </Suspense>
            }
          />
          <Route
            path="admin/last-man-standing"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LastManStandingPage />
              </Suspense>
            }
          />
          <Route
            path="shark-fantasy"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SharkFantasyPage />
              </Suspense>
            }
          />
          <Route
            path="admin/lineup-compare"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LineupComparePage />
              </Suspense>
            }
          />
          <Route
            path="admin/team-sheets"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamSheetsPage />
              </Suspense>
            }
          />
          <Route
            path="admin/gameweek"
            element={
              <Suspense fallback={<RouteFallback />}>
                <GameweekPostsPage />
              </Suspense>
            }
          />
          <Route
            path="admin/traffic"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SiteTrafficPage />
              </Suspense>
            }
          />
          <Route
            path="admin"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AdminHomePage />
              </Suspense>
            }
          />
          <Route
            path="admin/ask-log"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AskLogPage />
              </Suspense>
            }
          />
          <Route
            path="admin/email"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EmailAdminPage />
              </Suspense>
            }
          />
          <Route
            path="admin/social"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SocialPage />
              </Suspense>
            }
          />
          <Route
            path="admin/team-ratings"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamStrengthPage adminMode />
              </Suspense>
            }
          />
          <Route
            path="football/head-to-head"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MatchPreview />
              </Suspense>
            }
          />
          <Route path="fantasy" element={<Navigate to="/fpl/fixtures?view=heat-map" replace />} />
          <Route
            path="fpl/match-projections"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FplFixturesList />
              </Suspense>
            }
          />
          <Route
            path="fpl/gameweek"
            element={
              <Suspense fallback={<RouteFallback />}>
                <GameweekHubPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/gameweek/:season/:gw/:kind"
            element={
              <Suspense fallback={<RouteFallback />}>
                <GameweekReportPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/gameweek/:matchweek"
            element={
              <Suspense fallback={<RouteFallback />}>
                <GameweekPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/fixture/:fixtureId"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FixtureProjectionPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/optimal-squad"
            element={
              <Suspense fallback={<RouteFallback />}>
                <OptimalSquadPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/live"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FplLivePage />
              </Suspense>
            }
          />
          <Route
            path="fpl/rate-my-team"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SquadCheckPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/optimal-squad-so-far"
            element={
              <Suspense fallback={<RouteFallback />}>
                <HindsightOptimalSquadPage />
              </Suspense>
            }
          />
          <Route
            path="login"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Login />
              </Suspense>
            }
          />
          <Route
            path="football/matches/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MatchPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/formations"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FormationsPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/team-of-the-week/:gw"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamOfTheWeekPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/team-of-the-week"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TeamOfTheWeekPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/model-xi"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ModelXiAccuracyPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/value"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ValuePage />
              </Suspense>
            }
          />
          <Route
            path="fpl/injuries"
            element={
              <Suspense fallback={<RouteFallback />}>
                <InjuriesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/most-owned"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MostOwnedSquadPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/set-pieces"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SetPiecesPage />
              </Suspense>
            }
          />
          <Route
            path="football/model-accuracy"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ModelAccuracyPage />
              </Suspense>
            }
          />
          <Route
            path="football/model-scorecard"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ModelScorecardPage />
              </Suspense>
            }
          />
          <Route
            path="football/model-returns"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ModelReturnsPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/player-scout/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PlayerRecordPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/player-scout"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PlayerScoutPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/season-xi"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SeasonXiPage />
              </Suspense>
            }
          />
          {/* In the papers: the Newsroom and the Transfer Window merged. The
              old addresses redirect (also 301s in netlify.toml). */}
          <Route
            path="fpl/in-the-papers"
            element={
              <Suspense fallback={<RouteFallback />}>
                <InThePapersPage />
              </Suspense>
            }
          />
          <Route path="fpl/whats-changed" element={<Navigate to="/fpl/in-the-papers" replace />} />
          <Route
            path="fpl/price-risk"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PriceRiskPage />
              </Suspense>
            }
          />
          <Route path="fpl/market" element={<Navigate to="/fpl/in-the-papers" replace />} />
          <Route path="fpl/squad-check" element={<SquadCheckRedirect />} />
          <Route
            path="fpl/players/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PlayerPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/fixtures"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FplFixturesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/player-points"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PlayerProjectionsTablePage />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FplArticlesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles/always-captain-the-top-pick"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CaptainTopPickArticle />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles/xg-or-fdr"
            element={
              <Suspense fallback={<RouteFallback />}>
                <XgOrFdrArticle />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles/three-decisions-three-horizons"
            element={
              <Suspense fallback={<RouteFallback />}>
                <DecisionHorizonsArticle />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles/one-captain-or-two"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CaptainPairsArticle />
              </Suspense>
            }
          />
          <Route
            path="fpl/articles/should-you-always-captain-haaland"
            element={
              <Suspense fallback={<RouteFallback />}>
                <HaalandCaptainArticle />
              </Suspense>
            }
          />
          <Route
            path="fpl/scoring-rules"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ScoringRulesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/actual-matches"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ActualMatchesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/actual-matches/:matchweek"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ActualMatchesPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/actual-matches/fixture/:fixtureId"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ActualMatchDetailPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/compare"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ComparePlayersPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/minutes"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MinutesOutlookPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/line-ups"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TacticalRolesAdminPage />
              </Suspense>
            }
          />
          <Route
            path="fpl/tactical-roles"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TacticalRolesAdminPage adminMode />
              </Suspense>
            }
          />
          {/* NFL: the same hub -> stage -> page structure as Football and Fantasy (journey.ts). */}
          <Route
            path="nfl"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflHub />
              </Suspense>
            }
          />
          <Route
            path="nfl/fixtures"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflFixturesPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/tv-guide"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflTvGuidePage />
              </Suspense>
            }
          />
          <Route
            path="nfl/table"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflTablePage />
              </Suspense>
            }
          />
          <Route
            path="nfl/teams"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflTeamsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/teams/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflTeamPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/road-trips"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflRoadTripsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/pick-my-team"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflPickMyTeamPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/games/:gameId"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflGamePage />
              </Suspense>
            }
          />
          <Route
            path="nfl/seasons"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflSeasonsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/seasons/:season"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflSeasonPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/players"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflPlayersPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/snap-outlook"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflSnapOutlookPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/match-projections"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflMatchProjectionsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/match-projections/:gameId"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflMatchProjectionsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/player-projections"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflProjectionsPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/players/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflPlayerPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/fixture-heat-map"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflHeatMapPage />
              </Suspense>
            }
          />
          <Route
            path="nfl/scoring-rules"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NflScoringRulesPage />
              </Suspense>
            }
          />
          {/* Renamed 5 Oct 2026 (Chris): per-player projections, and the NFL menu's
              Fantasy section became Predict, as in Football and FPL. */}
          <Route path="nfl/projections" element={<Navigate to="/nfl/player-projections" replace />} />
          <Route path="nfl/fantasy" element={<Navigate to="/nfl" replace />} />
          <Route
            path="nfl/:stage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <StagePage themeKey="nfl" />
              </Suspense>
            }
          />
          {/* Tennis: the same hub -> stage -> page structure (journey.ts). */}
          <Route
            path="tennis"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisHub />
              </Suspense>
            }
          />
          <Route
            path="tennis/results"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisResultsPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/players"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisPlayersPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/players/:tour/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisPlayerPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/seasons"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisSeasonsPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/seasons/:tour/:year"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisSeasonPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/tournaments"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisTournamentsPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/tournaments/:tour/:slug"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisTournamentPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/tournaments/:tour/:slug/:year"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisEditionPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/head-to-head"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisH2HPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/head-to-head/:tour/:a/:b"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisH2HPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/grand-slams"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisSlamsPage />
              </Suspense>
            }
          />
          <Route
            path="tennis/tv-guide"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TennisTvGuidePage />
              </Suspense>
            }
          />
          <Route
            path="tennis/:stage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <StagePage themeKey="tennis" />
              </Suspense>
            }
          />
          {/* International: the same hub -> stage -> page structure (journey.ts),
              men's at /international/..., women's at /international/women/...
              (IntlGenderScope switches the data and links). Before :stage. */}
          {intlRoutes('men')}
          {intlRoutes('women')}
          <Route
            path="international/:stage"
            element={
              <Suspense fallback={<RouteFallback />}>
                <StagePage themeKey="international" />
              </Suspense>
            }
          />
          <Route path="nfl/standings" element={<NflOldStandingsRedirect />} />
          <Route path="nfl/standings/:season" element={<NflOldStandingsRedirect />} />
          <Route
            path="football/results-data"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ResultsData />
              </Suspense>
            }
          />
          <Route
            path="source-data"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SourceData />
              </Suspense>
            }
          />
          <Route
            path="data-health"
            element={
              <Suspense fallback={<RouteFallback />}>
                <DataHealth />
              </Suspense>
            }
          />
          <Route
            path="data-flow"
            element={
              <Suspense fallback={<RouteFallback />}>
                <DataFlow />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NotFoundPage />
              </Suspense>
            }
          />
        </Route>
      </Routes>
      </CanonicalPathRedirect>
    </BrowserRouter>
    </AuthProvider>
  );
}
