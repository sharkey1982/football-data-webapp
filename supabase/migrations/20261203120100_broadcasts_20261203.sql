-- UK TV broadcasts: research run 2026-12-03 (scheduled Claude task, following docs/broadcast-research.md).
-- Horizon 2026-12-03 to 2026-12-24, plus newly announced selections; competitions E0, E1, E2, E3, EC, SC0, UCL, UEL, UECL, LC, FAC, D1, I1, SP1, F1.
-- Added: LaLiga 19-21 Dec, 8 rows (kick-off times now set; Premier Sports / Disney+ late Saturday, whole-competition rights, probable;
--   Sat 19 Dec 15:15 Valencia v Espanyol left out (14:45-17:15 window); Getafe v Levante left out, kick-off time not set).
-- Checked, nothing new: FA Cup second round (thefa.com, 12 Nov) - every televised tie in the site's fixtures already stored;
--   Sky Sports live EFL page - picks to 19 Dec already stored; Premier League December picks already stored.
-- Not found: UCL matchday 6 (8-9 Dec) - tntsports.co.uk is geo-blocked from the research environment and Amazon's Prime Video
--   pages refuse automated fetches; no primary source names the Prime pick (Barcelona v Manchester City per trade press only);
--   Premier League Nottingham Forest v Everton (Sun 20 Dec 14:00), no official pick found;
--   Bundesliga per-match picks; Ligue 1 (no Ligue 1+ every-match statement); National League DAZN picks;
--   SPFL Saturday 15:00 games; EFL midweek 8-9, 15 Dec games beyond Sky's picks (efl.com midweek page renders no fixture list).
-- 8 rows.
select public.ingest_broadcasts($json$
[
 {
  "competition": "SP1",
  "home_team": "Sevilla FC",
  "away_team": "Racing de Santander",
  "kickoff_date": "2026-12-19",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "CA Osasuna",
  "away_team": "Villarreal",
  "kickoff_date": "2026-12-19",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Barcelona",
  "away_team": "Real Sociedad",
  "kickoff_date": "2026-12-19",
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
  "source": "LALIGA official: Disney+ exclusively streams all late Saturday LALIGA fixtures in the UK and Ireland (deal to 2027/28); checked 3 Dec 2026",
  "availability_notes": "Late-Saturday slot covered by LALIGA's exclusive Disney+ UK rights statement; no fixture-level listing checked."
 },
 {
  "competition": "SP1",
  "home_team": "Rayo Vallecano",
  "away_team": "Malaga CF",
  "kickoff_date": "2026-12-20",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Celta Vigo",
  "away_team": "Atletico Madrid",
  "kickoff_date": "2026-12-20",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Deportivo Alaves",
  "away_team": "Elche CF",
  "kickoff_date": "2026-12-20",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Deportivo de La Coruna",
  "away_team": "Real Madrid",
  "kickoff_date": "2026-12-20",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 },
 {
  "competition": "SP1",
  "home_team": "Athletic Bilbao",
  "away_team": "Real Betis",
  "kickoff_date": "2026-12-21",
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
  "source": "LALIGA official: Premier Sports primary UK broadcaster (340+ live matches a season) under the deal running to 2027/28; LaLiga fixture schedule; checked 3 Dec 2026",
  "availability_notes": "Whole-competition rights statement (Premier Sports is LALIGA's main UK partner); no fixture-level listing checked. Not a Saturday 3pm-window or late-Saturday (Disney+) slot."
 }
]
$json$::jsonb, 'research 2026-12-03');
