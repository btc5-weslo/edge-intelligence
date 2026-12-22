import { SportId } from "./types";

export interface LeagueDef {
  id: SportId;
  name: string;
  espnSport: string;
  espnLeague: string;
  oddsKey?: string;
  indoorDefault: boolean;
  fieldEvent?: boolean;
}

export const LEAGUES: LeagueDef[] = [
  { id: "nfl", name: "NFL", espnSport: "football", espnLeague: "nfl", oddsKey: "americanfootball_nfl", indoorDefault: false },
  { id: "nba", name: "NBA", espnSport: "basketball", espnLeague: "nba", oddsKey: "basketball_nba", indoorDefault: true },
  { id: "mlb", name: "MLB", espnSport: "baseball", espnLeague: "mlb", oddsKey: "baseball_mlb", indoorDefault: false },
  { id: "nhl", name: "NHL", espnSport: "hockey", espnLeague: "nhl", oddsKey: "icehockey_nhl", indoorDefault: true },
  { id: "ncaaf", name: "NCAAF", espnSport: "football", espnLeague: "college-football", oddsKey: "americanfootball_ncaaf", indoorDefault: false },
  { id: "ncaab", name: "NCAAB", espnSport: "basketball", espnLeague: "mens-college-basketball", oddsKey: "basketball_ncaab", indoorDefault: true },
  { id: "wnba", name: "WNBA", espnSport: "basketball", espnLeague: "wnba", oddsKey: "basketball_wnba", indoorDefault: true },
  { id: "ufc", name: "UFC / MMA", espnSport: "mma", espnLeague: "ufc", oddsKey: "mma_mixed_martial_arts", indoorDefault: true },
  { id: "tennis", name: "Tennis", espnSport: "tennis", espnLeague: "atp", oddsKey: "tennis_atp", indoorDefault: false },
  { id: "soccer", name: "Soccer", espnSport: "soccer", espnLeague: "eng.1", oddsKey: "soccer_epl", indoorDefault: false },
  { id: "boxing", name: "Boxing", espnSport: "boxing", espnLeague: "boxing", oddsKey: "boxing_boxing", indoorDefault: true },
  { id: "golf", name: "Golf", espnSport: "golf", espnLeague: "pga", oddsKey: "golf_pga", indoorDefault: false, fieldEvent: true },
  { id: "nascar", name: "NASCAR", espnSport: "racing", espnLeague: "nascar-premier", oddsKey: "motorsport_nascar", indoorDefault: false, fieldEvent: true },
  { id: "f1", name: "Formula 1", espnSport: "racing", espnLeague: "f1", indoorDefault: false, fieldEvent: true },
];

export const SOCCER_COMPETITIONS = [
  { league: "eng.1", name: "Premier League", oddsKey: "soccer_epl" },
  { league: "esp.1", name: "La Liga", oddsKey: "soccer_spain_la_liga" },
  { league: "ger.1", name: "Bundesliga", oddsKey: "soccer_germany_bundesliga" },
  { league: "ita.1", name: "Serie A", oddsKey: "soccer_italy_serie_a" },
  { league: "fra.1", name: "Ligue 1", oddsKey: "soccer_france_ligue_one" },
  { league: "usa.1", name: "MLS", oddsKey: "soccer_usa_mls" },
  { league: "uefa.champions", name: "Champions League", oddsKey: "soccer_uefa_champs_league" },
];

export const TENNIS_TOURS = [
  { league: "atp", name: "ATP" },
  { league: "wta", name: "WTA" },
];

export const SPORT_FRAMEWORK: Record<
  SportId,
  { title: string; stats: string[]; markets: string[]; model: string; caution: string }
> = {
  nfl: {
    title: "NFL intelligence",
    stats: ["Win-loss and home/road splits", "Scoring environment vs total", "Rest and venue", "Injury report", "Weather and wind"],
    markets: ["Moneyline", "Spread", "Total"],
    model: "Elo from season results, home-field adjustment, logistic cover/total mapping, Monte Carlo confirmation.",
    caution: "EPA, DVOA, and pressure rates are not invented when a licensed feed is unavailable.",
  },
  nba: {
    title: "NBA intelligence",
    stats: ["Record and home/away", "Scoring environment", "Injury report", "Back-to-back flags when schedule data exists"],
    markets: ["Moneyline", "Spread", "Total"],
    model: "Elo/logistic win probability with pace-aware total mapping and disagreement penalties.",
    caution: "Player props stay unmodeled unless minutes and role data are verified.",
  },
  mlb: {
    title: "MLB intelligence",
    stats: ["Standings", "Probable pitchers when posted", "Park and weather", "Run environment"],
    markets: ["Moneyline", "Run line", "Total"],
    model: "Pythagorean/Elo blend plus Poisson run distributions for totals.",
    caution: "Offseason slates correctly return empty rather than placeholder games.",
  },
  nhl: {
    title: "NHL intelligence",
    stats: ["Standings and goal differential", "Home ice", "Official NHL scores", "Indoor venue"],
    markets: ["Moneyline", "Puck line", "Total"],
    model: "Poisson goal model with Elo confirmation.",
    caution: "Starting goalie confirmation is required before treating a side as fully informed.",
  },
  soccer: {
    title: "Soccer intelligence",
    stats: ["League table", "Home advantage", "Draw probability", "Fixture congestion when dates exist"],
    markets: ["Match winner", "Draw", "Totals"],
    model: "Independent Poisson score distributions with explicit draw probability.",
    caution: "NBA-style ratings are not applied to soccer.",
  },
  ufc: {
    title: "UFC / MMA intelligence",
    stats: ["Card listing", "Fighter names", "Event status"],
    markets: ["Fight winner"],
    model: "Restricted model: market-independent quality is limited without verified striking/grappling rates.",
    caution: "Win streaks alone are never treated as sufficient evidence.",
  },
  tennis: {
    title: "Tennis intelligence",
    stats: ["Tournament listing", "Match status", "Surface when provided"],
    markets: ["Match winner"],
    model: "Restricted until serve/return samples are available.",
    caution: "Head-to-head records are supporting context only.",
  },
  ncaaf: {
    title: "College football intelligence",
    stats: ["Record", "Home field", "Venue weather"],
    markets: ["Moneyline", "Spread", "Total"],
    model: "Elo/logistic with wider uncertainty than NFL.",
    caution: "Roster turnover and missing advanced stats reduce confidence.",
  },
  ncaab: {
    title: "College basketball intelligence",
    stats: ["Record", "Home court", "Scoring environment"],
    markets: ["Moneyline", "Spread", "Total"],
    model: "Elo/logistic with college-specific uncertainty.",
    caution: "Incomplete injury reporting lowers data quality.",
  },
  wnba: {
    title: "WNBA intelligence",
    stats: ["Record", "Home/away", "Injuries when posted"],
    markets: ["Moneyline", "Spread", "Total"],
    model: "Same family as NBA with WNBA sample-size caution.",
    caution: "Offseason dates return empty slates.",
  },
  boxing: {
    title: "Boxing intelligence",
    stats: ["Verified card listing when a public feed responds"],
    markets: ["Fight winner"],
    model: "Restricted. No pick is issued without a verified bout and price.",
    caution: "If the public boxing feed is unavailable, the module stays UNVERIFIED.",
  },
  golf: {
    title: "Golf intelligence",
    stats: ["Tournament field", "Leaderboard order", "Event status"],
    markets: ["Outright / field"],
    model: "Field events are listed from ESPN. Outright prices stay UNVERIFIED without a futures feed.",
    caution: "Stroke averages are not invented.",
  },
  nascar: {
    title: "NASCAR intelligence",
    stats: ["Race listing", "Finishing order when posted"],
    markets: ["Race winner"],
    model: "Restricted until verified race and price data exist.",
    caution: "Season points are context, not a wager by themselves.",
  },
  f1: {
    title: "Formula 1 intelligence",
    stats: ["Grand Prix listing", "Finishing order when posted"],
    markets: ["Race winner"],
    model: "Restricted until verified session and price data exist.",
    caution: "Practice pace is not treated as a confirmed result.",
  },
};

export function leagueById(id: string): LeagueDef | undefined {
  return LEAGUES.find((l) => l.id === id);
}

export const SPORT_IDS = LEAGUES.map((l) => l.id);
