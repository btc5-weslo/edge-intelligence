import { fetchJson } from "./http";
import { letterGrade } from "./grading";

export interface SeasonProjection {
  sport: string;
  category: string;
  prediction: string;
  grade: string;
  gradeScore: number;
  probability: number | null;
  evidence: string;
  opposing: string;
  variables: string;
  odds: string;
  status: "projection" | "confirmed";
  updatedAt: string;
}

interface StandingRow {
  team: string;
  wins: number;
  losses: number;
  pct: number;
  seed: string | null;
}

async function espnStandings(path: string): Promise<StandingRow[]> {
  const { data } = await fetchJson<{ children?: { standings?: { entries?: Record<string, unknown>[] }; children?: { standings?: { entries?: Record<string, unknown>[] } }[] }[] }>(
    `https://site.api.espn.com/apis/v2/sports/${path}/standings`,
    { ttlMs: 10 * 60_000 },
  );
  const rows: StandingRow[] = [];
  const walk = (node: { standings?: { entries?: Record<string, unknown>[] }; children?: unknown[] }) => {
    for (const entry of node.standings?.entries || []) {
      const team = (entry.team as { displayName?: string }) || {};
      const stats: Record<string, { name?: string; value?: number; displayValue?: string }> = {};
      for (const stat of (entry.stats as { name?: string; value?: number; displayValue?: string }[]) || []) {
        if (stat.name && stats[stat.name] == null) stats[stat.name] = stat;
      }
      const wins = Number(stats.wins?.value ?? stats.wins?.displayValue ?? 0);
      const losses = Number(stats.losses?.value ?? stats.losses?.displayValue ?? 0);
      const ties = Number(stats.ties?.value ?? 0);
      const points = Number(stats.points?.value ?? 0);
      const played = Number(stats.gamesPlayed?.value ?? wins + losses + ties);
      const pct = Number(stats.winPercent?.value ?? (played ? (wins + 0.5 * ties) / played : 0));
      const tableScore = stats.gamesPlayed && points > 0 ? points / Math.max(played * 3, 1) : pct;
      rows.push({
        team: team.displayName || "Unknown",
        wins,
        losses,
        pct: tableScore,
        seed: stats.playoffSeed?.displayValue || stats.rank?.displayValue || null,
      });
    }
    for (const child of (node.children as typeof node[]) || []) walk(child);
  };
  for (const child of data.children || []) walk(child);
  return rows.filter((r) => r.wins + r.losses >= 8).sort((a, b) => b.pct - a.pct || b.wins - a.wins);
}

function project(sport: string, category: string, rows: StandingRow[], updatedAt: string): SeasonProjection[] {
  if (!rows.length) {
    return [{
      sport,
      category,
      prediction: "UNVERIFIED",
      grade: "F",
      gradeScore: 20,
      probability: null,
      evidence: "No verified standings rows were returned.",
      opposing: "Without a table, no season projection is issued.",
      variables: "Standings feed availability",
      odds: "UNVERIFIED",
      status: "projection",
      updatedAt,
    }];
  }
  const leader = rows[0];
  const second = rows[1];
  const games = leader.wins + leader.losses;
  const score = Math.min(78, 40 + Math.round(leader.pct * 25) + Math.min(12, games / 4));
  return [
    {
      sport,
      category,
      prediction: `${leader.team} has the highest verified win percentage among teams with at least 8 games`,
      grade: letterGrade(score),
      gradeScore: score,
      probability: Math.min(0.72, Math.max(0.18, leader.pct * 0.7)),
      evidence: `${leader.team} is ${leader.wins}-${leader.losses} (${(leader.pct * 100).toFixed(1)}%) in the current ESPN standings.`,
      opposing: second ? `${second.team} is next at ${second.wins}-${second.losses}; remaining schedule can still change the order.` : "No second-place row was available.",
      variables: "Injuries, remaining schedule, and tiebreakers.",
      odds: "UNVERIFIED",
      status: "projection",
      updatedAt,
    },
  ];
}

export async function buildSeasonPredictions(): Promise<{ updatedAt: string; projections: SeasonProjection[]; notes: string[] }> {
  const updatedAt = new Date().toISOString();
  const jobs: Array<[string, string, string]> = [
    ["NFL", "Conference / playoff positioning", "football/nfl"],
    ["NBA", "Conference / playoff positioning", "basketball/nba"],
    ["NHL", "Conference / playoff positioning", "hockey/nhl"],
    ["MLB", "Division / playoff positioning", "baseball/mlb"],
    ["WNBA", "Playoff positioning", "basketball/wnba"],
    ["NCAAF", "Conference positioning", "football/college-football"],
    ["NCAAB", "Conference positioning", "basketball/mens-college-basketball"],
    ["Soccer", "League table leader", "soccer/eng.1"],
  ];
  const projections: SeasonProjection[] = [];
  const notes = [
    "These are projections from current verified standings, not confirmed champions or award winners.",
    "Futures odds stay UNVERIFIED unless a live futures price is posted by a configured odds provider.",
  ];
  for (const [sport, category, path] of jobs) {
    try {
      projections.push(...project(sport, category, await espnStandings(path), updatedAt));
    } catch (err) {
      projections.push({
        sport,
        category,
        prediction: "UNVERIFIED",
        grade: "F",
        gradeScore: 15,
        probability: null,
        evidence: err instanceof Error ? err.message : "Standings unavailable",
        opposing: "No projection is issued without a verified table.",
        variables: "Feed availability",
        odds: "UNVERIFIED",
        status: "projection",
        updatedAt,
      });
    }
  }
  for (const sport of ["UFC / MMA", "Boxing", "Tennis", "Golf", "NASCAR", "Formula 1"]) {
    projections.push({
      sport,
      category: "Season / series outlook",
      prediction: "UNVERIFIED",
      grade: "F",
      gradeScore: 18,
      probability: null,
      evidence: "A complete verified season table or futures market is not available from the current public feeds.",
      opposing: "Issuing a champion or award pick without that evidence would be speculative.",
      variables: "Event calendar, verified results, futures prices",
      odds: "UNVERIFIED",
      status: "projection",
      updatedAt,
    });
  }
  return { updatedAt, projections, notes };
}
