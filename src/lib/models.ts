import { ModelVote } from "./types";

export function clamp(p: number, lo = 0.02, hi = 0.98): number {
  return Math.min(hi, Math.max(lo, p));
}

export function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function eloExpected(ratingA: number, ratingB: number, homeAdv = 0): number {
  return 1 / (1 + 10 ** ((ratingB - (ratingA + homeAdv)) / 400));
}

export function eloUpdate(rating: number, expected: number, score: number, k = 20): number {
  return rating + k * (score - expected);
}

export function recordToWinPct(record: string | null): number | null {
  if (!record) return null;
  const m = record.match(/(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return null;
  const w = Number(m[1]);
  const l = Number(m[2]);
  const t = m[3] ? Number(m[3]) : 0;
  const n = w + l + t;
  if (n < 1) return null;
  return (w + 0.5 * t) / n;
}

export function winPctToElo(pct: number, games: number): number {
  const shrink = games / (games + 8);
  const p = clamp(0.5 + (pct - 0.5) * shrink, 0.08, 0.92);
  return 1500 + 400 * Math.log10(p / (1 - p));
}

export function parseRecordGames(record: string | null): number {
  if (!record) return 0;
  const m = record.match(/(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return 0;
  return Number(m[1]) + Number(m[2]) + (m[3] ? Number(m[3]) : 0);
}

export function poissonPmf(k: number, lambda: number): number {
  if (lambda < 0 || k < 0) throw new Error("Poisson parameters must be non-negative");
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

export function poissonMatchProbs(lambdaHome: number, lambdaAway: number, maxGoals = 12): {
  home: number;
  draw: number;
  away: number;
  over: (line: number) => number;
} {
  let home = 0;
  let draw = 0;
  let away = 0;
  const totals: number[] = [];
  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      const p = poissonPmf(h, lambdaHome) * poissonPmf(a, lambdaAway);
      if (h > a) home += p;
      else if (h === a) draw += p;
      else away += p;
      totals[h + a] = (totals[h + a] || 0) + p;
    }
  }
  const mass = home + draw + away;
  return {
    home: home / mass,
    draw: draw / mass,
    away: away / mass,
    over: (line: number) => {
      let o = 0;
      for (let t = 0; t < totals.length; t++) {
        if (t > line) o += totals[t] || 0;
      }
      return o / mass;
    },
  };
}

export function bayesianUpdate(prior: number, likelihoodWin: number, strength = 8): number {
  const a = prior * strength + likelihoodWin * strength;
  const b = (1 - prior) * strength + (1 - likelihoodWin) * strength;
  return a / (a + b);
}

export function monteCarloWinProb(
  pHome: number,
  n = 4000,
  rng: () => number = Math.random,
): { home: number; stderr: number } {
  let wins = 0;
  for (let i = 0; i < n; i++) if (rng() < pHome) wins++;
  const home = wins / n;
  const stderr = Math.sqrt((home * (1 - home)) / n);
  return { home, stderr };
}

export function disagreement(probs: number[]): number {
  if (probs.length < 2) return 0;
  const mean = probs.reduce((s, p) => s + p, 0) / probs.length;
  const variance = probs.reduce((s, p) => s + (p - mean) ** 2, 0) / probs.length;
  return Math.sqrt(variance);
}

export function ensemble(votes: ModelVote[]): {
  probability: number;
  disagreement: number;
  penalty: number;
} {
  if (!votes.length) throw new Error("Ensemble needs at least one model");
  const independent = votes.filter((v) => v.name !== "market");
  const pool = independent.length ? independent : votes;
  const mean = pool.reduce((s, v) => s + v.probability, 0) / pool.length;
  const d = disagreement(pool.map((v) => v.probability));
  const penalty = Math.min(0.12, d * 0.8);
  const shrunk = 0.5 + (mean - 0.5) * (1 - penalty * 2);
  return { probability: clamp(shrunk), disagreement: d, penalty };
}

export function homeAdvantage(sport: string): number {
  switch (sport) {
    case "nba":
    case "wnba":
    case "ncaab":
      return 65;
    case "nfl":
    case "ncaaf":
      return 48;
    case "nhl":
      return 35;
    case "mlb":
      return 24;
    case "soccer":
      return 55;
    default:
      return 30;
  }
}

export function sportScoreLambda(sport: string, winPct: number | null): number {
  const p = winPct ?? 0.5;
  switch (sport) {
    case "nhl":
      return 2.4 + (p - 0.5) * 1.6;
    case "mlb":
      return 4.1 + (p - 0.5) * 2.2;
    case "soccer":
      return 1.15 + (p - 0.5) * 1.1;
    case "nfl":
    case "ncaaf":
      return 21 + (p - 0.5) * 10;
    case "nba":
    case "wnba":
    case "ncaab":
      return 110 + (p - 0.5) * 18;
    default:
      return 1;
  }
}

export function coverProbability(modelWin: number, spread: number, sport: string): number {
  const scale =
    sport === "nba" || sport === "ncaab" || sport === "wnba"
      ? 11
      : sport === "nfl" || sport === "ncaaf"
        ? 13.5
        : sport === "mlb"
          ? 3.2
          : sport === "nhl"
            ? 1.6
            : 1.4;
  const impliedMargin = (modelWin - 0.5) * scale * 2.2;
  const z = (impliedMargin + spread) / scale;
  return clamp(logistic(z * 1.15));
}

export function totalOverProbability(lambdaTotal: number, line: number, sport: string): number {
  if (sport === "soccer" || sport === "nhl" || sport === "mlb") {
    const match = poissonMatchProbs(lambdaTotal / 2, lambdaTotal / 2, sport === "mlb" ? 18 : 12);
    return clamp(match.over(line));
  }
  const sd = sport === "nba" || sport === "ncaab" || sport === "wnba" ? 12 : 10;
  const z = (lambdaTotal - line) / sd;
  return clamp(logistic(z * 1.2));
}
