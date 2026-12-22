export type SportId =
  | "nfl"
  | "nba"
  | "mlb"
  | "nhl"
  | "soccer"
  | "ufc"
  | "tennis"
  | "ncaaf"
  | "ncaab"
  | "wnba"
  | "boxing"
  | "golf"
  | "nascar"
  | "f1";

export type Freshness = "fresh" | "aging" | "stale" | "unavailable";
export type GameStatus = "scheduled" | "live" | "final" | "postponed" | "unknown";
export type Qualification =
  | "premium"
  | "strong"
  | "moderate"
  | "watchlist"
  | "no_bet";

export type EvidenceKind =
  | "verified"
  | "statistical"
  | "model"
  | "opinion"
  | "unavailable";

export interface Provenance {
  provider: string;
  sourceRef: string;
  retrievedAt: string;
  lastVerifiedAt: string;
  freshness: Freshness;
  quality: number;
  timezone: string;
}

export interface TeamSide {
  id: string;
  name: string;
  abbr: string;
  score: number | null;
  record: string | null;
  winner: boolean | null;
  logo?: string;
}

export interface MarketPrice {
  sportsbook: string;
  market: string;
  selection: string;
  american: number | null;
  line: number | null;
  openAmerican: number | null;
  openLine: number | null;
}

export interface InjuryItem {
  athlete: string;
  team: string;
  status: string;
  detail: string;
  sport: SportId;
  provenance: Provenance;
}

export interface SportEvent {
  id: string;
  providerEventId: string;
  sport: SportId;
  league: string;
  name: string;
  startTime: string;
  status: GameStatus;
  statusDetail: string;
  home: TeamSide;
  away: TeamSide;
  venue: string | null;
  venueCity: string | null;
  venueState: string | null;
  venueLat: number | null;
  venueLon: number | null;
  indoor: boolean | null;
  markets: MarketPrice[];
  provenance: Provenance;
}

export interface ModelVote {
  name: string;
  probability: number;
  notes: string;
}

export interface Opportunity {
  id: string;
  eventId: string;
  sport: SportId;
  league: string;
  eventName: string;
  startTime: string;
  market: string;
  selection: string;
  sportsbook: string | null;
  american: number | null;
  line: number | null;
  impliedProb: number | null;
  noVigProb: number | null;
  modelProb: number | null;
  adjustedProb: number | null;
  edge: number | null;
  evPct: number | null;
  disagreement: number | null;
  confidence: number;
  dataQuality: number;
  qualification: Qualification;
  models: ModelVote[];
  reasons: string[];
  risks: string[];
  invalidateIf: string[];
  freshness: Freshness;
  verifiedAt: string | null;
  gradeScore: number;
  grade: string;
  sources: string;
  supportingAnalysis: string;
}

export interface ProviderStatus {
  id: string;
  name: string;
  requiresKey: boolean;
  configured: boolean;
  ok: boolean;
  message: string;
  lastCheckedAt: string | null;
  latencyMs: number | null;
}

export interface WeatherReport {
  venue: string;
  source: string;
  temperatureF: number | null;
  windMph: number | null;
  precipProb: number | null;
  summary: string;
  retrievedAt: string;
  ok: boolean;
  message: string;
}
