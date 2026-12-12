-- UK TV broadcasts: research run 2026-12-10 (scheduled Claude task).
-- Horizon 2026-12-10 to 2026-12-31 plus later selections already announced; E1; 9 rows.
-- Not found: National League December 2026 picks (no official 2026/27 list reachable);
--   Cambridge v Stevenage (18 Dec), Bristol City v Cardiff and Millwall v Charlton (19 Dec),
--   Mansfield v Leyton Orient (22 Dec) and unpicked 29 Dec EFL games: no channel in any official source;
--   FA Cup third round: no TV picks announced yet; SPFL: no selections since 27 Nov (already stored).
select public.ingest_broadcasts($json$
[
 {
  "competition": "E1",
  "home_team": "Lincoln",
  "away_team": "Norwich",
  "kickoff_date": "2026-12-13",
  "kickoff_time": "14:00",
  "status": "confirmed_not_televised",
  "source": "Lincoln City official: TV selections until January are confirmed (\"This match will not be broadcast on TV\"); Norwich City official page says it will not be on any Sky Sports channel. Checked 10 Dec 2026",
  "source_url": "https://www.weareimps.com/news/tv-selections-until-january-are-confirmed",
  "confidence": "confirmed_primary",
  "availability_notes": "Moved from Sat 12 Dec 15:00 to Sun 13 Dec 14:00 by agreement between the clubs; both clubs state it is not televised."
 },
 {
  "competition": "E1",
  "home_team": "Burnley",
  "away_team": "Lincoln",
  "kickoff_date": "2026-12-29",
  "kickoff_time": "19:45",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports+",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Lincoln City official: TV selections until January are confirmed, checked 10 Dec 2026",
  "source_url": "https://www.weareimps.com/news/tv-selections-until-january-are-confirmed",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Norwich",
  "away_team": "Bristol City",
  "kickoff_date": "2027-01-31",
  "kickoff_time": "12:00",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports Football",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Bristol City",
  "away_team": "Middlesbrough",
  "kickoff_date": "2027-02-05",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports Football",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Bristol City",
  "away_team": "Southampton",
  "kickoff_date": "2027-02-13",
  "kickoff_time": "12:30",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports+",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary",
  "availability_notes": "Clashes with FA Cup fourth round; club says it will be rearranged if either side progresses in round three."
 },
 {
  "competition": "E1",
  "home_team": "Blackburn",
  "away_team": "Bristol City",
  "kickoff_date": "2027-02-16",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports Football",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Watford",
  "away_team": "Bristol City",
  "kickoff_date": "2027-02-20",
  "kickoff_time": "12:30",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports+",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Bristol City",
  "away_team": "Charlton",
  "kickoff_date": "2027-02-27",
  "kickoff_time": "12:30",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports+",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 },
 {
  "competition": "E1",
  "home_team": "Bristol City",
  "away_team": "Birmingham",
  "kickoff_date": "2027-03-02",
  "kickoff_time": "20:00",
  "status": "confirmed_broadcast",
  "broadcaster": "Sky Sports",
  "channel": "Sky Sports Football",
  "streaming_service": "Sky Go / NOW",
  "access_type": "subscription",
  "delivery_methods": [
   "tv_channel",
   "streaming",
   "app"
  ],
  "source": "Bristol City FC official: Fixture updates for Sky Sports (5 Nov 2026), checked 10 Dec 2026",
  "source_url": "https://www.bcfc.co.uk/city-men-news/fixture-updates-for-sky-sports/",
  "confidence": "confirmed_primary"
 }
]
$json$::jsonb, 'research 2026-12-10');
