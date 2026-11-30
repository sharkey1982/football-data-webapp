-- UK TV broadcasts: research run 2026-11-30 (scheduled Claude task, following docs/broadcast-research.md).
-- Horizon 2026-11-30 to 2026-12-21, plus newly announced selections; competitions E0, E1, E2, E3, EC, SC0, UCL, UEL, UECL, LC, FAC, D1, I1, SP1, F1.
-- Added: Carabao Cup QF Crystal Palace v Sunderland (Wed 16 Dec 19:30, Sky Sports; cpfc.co.uk 4 Nov 2026),
--   Liverpool v Bournemouth (Wed 16 Dec 20:00, Sky Sports + ITV; liverpoolfc.com), Fleetwood Town v Everton (Sky Sports,
--   probable, from the club statement that every Carabao Cup match is live on Sky Sports);
--   Serie A 18-20 Dec, 8 rows (DAZN whole-competition rights, probable; Sat 19 Dec 14:00 and 17:00 games left out, 14:45-17:15 window);
--   LaLiga 11-14 Dec, 9 rows (Premier Sports / Disney+ late Saturday, whole-competition rights, probable; Sat 12 Dec 15:15 game left out).
-- Checked, nothing new: Sky Sports live EFL page (16 Nov 2026) - every pick to 19 Dec already stored;
--   SPFL Premiership picks to 4 Jan (Scotsman report of the SPFL announcement) all already stored.
-- Not found: UCL matchday 6 (8-9 Dec) - Prime Video UK December page (11 Nov) still says 'Fixture TBC' for 8 Dec, and no TNT Sports
--   UCL listing reachable; Barcelona v Manchester City reported as the Prime pick by trade press only;
--   Premier League Nottingham Forest v Everton (moved to Sun 20 Dec 14:00; no official TV pick found, premierleague.com article not reachable);
--   Premier League matchweeks 21-23 already stored; Ligue 1 (no Ligue 1+ every-match statement); Bundesliga per-match picks;
--   National League DAZN picks; LaLiga 20 Dec (kick-off times not set); EFL midweek 1, 8-9, 15 Dec games beyond Sky's picks.
-- Fixture date: Fleetwood Town v Everton reported (Everton's X account, via fan press) as Tue 15 Dec 19:00; site has Thu 17 Dec 20:00.
-- 21 rows.
select public.ingest_broadcasts($json$
[
 {
  "competition": "LC",
  "home_team": "Crystal Palace",
  "away_team": "Sunderland",
  "kickoff_date": "2026-12-16",
  "kickoff_time": "19:30",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports (channel TBC)",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Crystal Palace official: Carabao Cup quarter-final date confirmed ('broadcast live on Sky Sports'), checked 30 Nov 2026",
  "source_url": "https://www.cpfc.co.uk/news/announcement/date-confirmed-for-carabao-cup-quarter-final/",
  "confidence": "confirmed_primary",
  "availability_notes": "Club's official confirmation; channel not yet named."
 },
 {
  "competition": "LC",
  "home_team": "Liverpool",
  "away_team": "Bournemouth",
  "kickoff_date": "2026-12-16",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports (channel TBC)",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Liverpool FC official: Carabao Cup quarter-final fixture details ('shown live on ITV and Sky Sports in the UK'), checked 30 Nov 2026",
  "source_url": "https://www.liverpoolfc.com/news/liverpool-bournemouth-carabao-cup-quarter-final-fixture-details",
  "confidence": "confirmed_primary",
  "availability_notes": "Club's official confirmation; also live on ITV. Channel not yet named."
 },
 {
  "competition": "LC",
  "home_team": "Liverpool",
  "away_team": "Bournemouth",
  "kickoff_date": "2026-12-16",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "broadcaster": "ITV",
  "channel": "ITV (channel TBC)",
  "streaming_service": "ITVX (check live availability)",
  "access_type": "free",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app",
   "web"
  ],
  "source": "Liverpool FC official: Carabao Cup quarter-final fixture details ('shown live on ITV and Sky Sports in the UK'), checked 30 Nov 2026",
  "source_url": "https://www.liverpoolfc.com/news/liverpool-bournemouth-carabao-cup-quarter-final-fixture-details",
  "confidence": "confirmed_primary",
  "availability_notes": "Club's official confirmation; also live on Sky Sports. ITV channel not yet named."
 },
 {
  "competition": "LC",
  "home_team": "Fleetwood Town",
  "away_team": "Everton",
  "kickoff_date": "2026-12-17",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports (channel TBC)",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Crystal Palace official: 'every Carabao Cup match is being broadcast live on Sky Sports for fans in the UK' this season, checked 30 Nov 2026",
  "source_url": "https://www.cpfc.co.uk/news/announcement/date-confirmed-for-carabao-cup-quarter-final/",
  "confidence": "probable",
  "availability_notes": "Whole-competition statement; no fixture-level listing found. Fan press reports the tie moved to Tue 15 Dec 19:00 (site has Thu 17 Dec 20:00)."
 },
 {
  "competition": "I1",
  "home_team": "Frosinone Calcio",
  "away_team": "SS Lazio",
  "kickoff_date": "2026-12-18",
  "kickoff_time": "17:30",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "US Lecce",
  "away_team": "Inter Milan",
  "kickoff_date": "2026-12-18",
  "kickoff_time": "19:45",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "Roma",
  "away_team": "Juventus",
  "kickoff_date": "2026-12-19",
  "kickoff_time": "19:45",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "ACF Fiorentina",
  "away_team": "Bologna FC 1909",
  "kickoff_date": "2026-12-20",
  "kickoff_time": "11:30",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "Venezia FC",
  "away_team": "AC Monza",
  "kickoff_date": "2026-12-20",
  "kickoff_time": "14:00",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "Torino FC",
  "away_team": "Cagliari Calcio",
  "kickoff_date": "2026-12-20",
  "kickoff_time": "14:00",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "Genoa CFC",
  "away_team": "Udinese Calcio",
  "kickoff_date": "2026-12-20",
  "kickoff_time": "17:00",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "I1",
  "home_team": "Atalanta",
  "away_team": "Napoli",
  "kickoff_date": "2026-12-20",
  "kickoff_time": "19:45",
  "status": "confirmed_broadcast",
  "broadcaster": "DAZN",
  "channel": "DAZN",
  "streaming_service": "DAZN",
  "access_type": "subscription",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "watch_url": "https://www.dazn.com/en-GB",
  "source": "DAZN official: every 2026/27 Serie A game available on DAZN in the UK and Ireland (live or on demand; Saturday 14:45-17:15 games excepted); checked 30 Nov 2026",
  "source_url": "https://www.dazn.com/en-US/news/soccer/serie-a-watch-in-uk-ireland-on-dazn/12b9k1cfyat9710b0eu33mtrdb",
  "confidence": "probable",
  "availability_notes": "Whole-competition rights statement; no fixture-level listing checked. Not a Saturday 3pm-window game. The BBC also shows some Serie A games (not identified here)."
 },
 {
  "competition": "SP1",
  "home_team": "Elche CF",
  "away_team": "Sevilla FC",
  "kickoff_date": "2026-12-11",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Levante UD",
  "away_team": "Deportivo Alaves",
  "kickoff_date": "2026-12-12",
  "kickoff_time": "13:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Malaga CF",
  "away_team": "Barcelona",
  "kickoff_date": "2026-12-12",
  "kickoff_time": "17:30",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Real Betis",
  "away_team": "Racing de Santander",
  "kickoff_date": "2026-12-12",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Disney+",
  "channel": "Disney+",
  "streaming_service": "Disney+",
  "delivery_methods": [
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Disney+ exclusively streams all late Saturday LALIGA fixtures in the UK and Ireland (deal to 2027/28); checked 30 Nov 2026",
  "availability_notes": "Late-Saturday slot covered by LALIGA's exclusive Disney+ UK rights statement; no fixture-level listing checked."
 },
 {
  "competition": "SP1",
  "home_team": "Atletico Madrid",
  "away_team": "Valencia CF",
  "kickoff_date": "2026-12-13",
  "kickoff_time": "13:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Deportivo de La Coruna",
  "away_team": "Athletic Bilbao",
  "kickoff_date": "2026-12-13",
  "kickoff_time": "15:15",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Real Sociedad",
  "away_team": "Getafe",
  "kickoff_date": "2026-12-13",
  "kickoff_time": "17:30",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Real Madrid",
  "away_team": "CA Osasuna",
  "kickoff_date": "2026-12-13",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "RCD Espanyol",
  "away_team": "Celta Vigo",
  "kickoff_date": "2026-12-14",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "access_type": "subscription",
  "source_url": "https://www.laliga.com/en-GB/news/laliga-announces-landmark-broadcast-deals-with-premier-sports-and-disney-in-the-uk-and-ireland",
  "confidence": "probable",
  "broadcaster": "Premier Sports",
  "channel": "Premier Sports",
  "streaming_service": "Premier Sports Player",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 30 Nov 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 }
]
$json$::jsonb, 'research 2026-11-30');
