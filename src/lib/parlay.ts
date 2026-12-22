import { decimalToAmerican, expectedValue, parlayDecimal } from "./odds";
import { letterGrade } from "./grading";

export interface ParlayLeg {
  id: string;
  eventId: string;
  label: string;
  american: number | null;
  probability: number | null;
  verified: boolean;
  stale: boolean;
  marketOpen: boolean;
  sport?: string;
  market?: string;
  sportsbook?: string | null;
  gradeScore?: number;
  grade?: string;
}

export interface CorrelationNote {
  level: "none" | "low" | "material" | "unmodeled";
  message: string;
}

export function detectCorrelation(legs: ParlayLeg[]): CorrelationNote {
  const byEvent = new Map<string, number>();
  for (const leg of legs) byEvent.set(leg.eventId, (byEvent.get(leg.eventId) || 0) + 1);
  const sameGame = [...byEvent.values()].some((n) => n > 1);
  if (!sameGame) {
    return {
      level: "none",
      message: "Legs are from different events. Independence is a working assumption, not a guarantee.",
    };
  }
  return {
    level: "material",
    message: "Same-game legs are correlated. Joint probability is haircut and disclosed; legs are not treated as independent.",
  };
}

function correlatedJoint(legs: ParlayLeg[]): number | null {
  if (legs.some((l) => l.probability == null)) return null;
  const independent = legs.reduce((p, l) => p * (l.probability as number), 1);
  const byEvent = new Map<string, number>();
  for (const leg of legs) byEvent.set(leg.eventId, (byEvent.get(leg.eventId) || 0) + 1);
  const extra = [...byEvent.values()].reduce((s, n) => s + Math.max(0, n - 1), 0);
  if (!extra) return independent;
  return independent * 0.82 ** extra;
}

export function analyzeParlay(legs: ParlayLeg[], stake = 1) {
  const reasons: string[] = [];
  if (legs.length < 2) reasons.push("A parlay requires at least two legs.");
  if (legs.length > 15) reasons.push("This builder supports up to 15 legs.");
  const ids = new Set(legs.map((l) => l.id));
  if (ids.size !== legs.length) reasons.push("Duplicate legs are not allowed.");
  if (legs.some((l) => !l.verified)) reasons.push("One or more selections are unverified.");
  if (legs.some((l) => l.stale)) reasons.push("One or more prices are stale.");
  if (legs.some((l) => !l.marketOpen)) reasons.push("One or more markets are closed or suspended.");
  if (legs.some((l) => l.american == null)) reasons.push("One or more legs have no verified price.");
  if (legs.some((l) => l.probability == null)) reasons.push("One or more legs have no model probability.");

  const correlation = detectCorrelation(legs);
  const priced = legs.every((l) => l.american != null);
  const modeled = legs.every((l) => l.probability != null);
  const decimal = priced && legs.length ? parlayDecimal(legs.map((l) => l.american as number)) : null;
  const independentJoint = modeled ? legs.reduce((p, l) => p * (l.probability as number), 1) : null;
  const jointProbability = correlatedJoint(legs);
  const ev =
    jointProbability != null && decimal != null
      ? expectedValue(jointProbability, decimalToAmerican(decimal), stake)
      : null;
  const weakest = modeled ? [...legs].sort((a, b) => (a.probability ?? 1) - (b.probability ?? 1))[0] : null;
  const avgGrade = legs.length ? legs.reduce((s, l) => s + (l.gradeScore ?? 40), 0) / legs.length : 0;
  const gradeScore = Math.max(0, Math.min(79, Math.round(avgGrade - (correlation.level === "material" ? 8 : 0) - Math.max(0, legs.length - 3) * 2)));

  return {
    legs: legs.length,
    rejected: reasons.length > 0,
    reasons,
    correlation,
    combinedDecimal: decimal,
    combinedAmerican: decimal != null ? decimalToAmerican(decimal) : null,
    independentJoint,
    jointProbability,
    modeled: jointProbability != null,
    payout: decimal != null ? stake * decimal : null,
    profit: decimal != null ? stake * decimal - stake : null,
    evPct: ev?.evPct ?? null,
    weakest,
    gradeScore,
    grade: letterGrade(gradeScore),
    biggestRisk: weakest ? `${weakest.label} is the weakest modeled leg.` : "No modeled leg is available to rank risk.",
  };
}

export function optimizeParlays(
  candidates: ParlayLeg[],
  opts: {
    legs: number;
    minProb?: number;
    maxDecimal?: number;
    minDecimal?: number;
    objective: "probability" | "ev" | "balanced";
  },
) {
  const generated = generateEliteParlays(candidates, { legs: opts.legs, mode: "multi" });
  const rows = [generated.conservative, generated.balanced, generated.higherPayout].filter(Boolean) as EliteParlay[];
  return rows
    .map((row) => ({ legs: row.legs, analysis: row.analysis }))
    .filter((row) => (opts.minProb == null ? true : (row.analysis.jointProbability ?? 0) >= opts.minProb))
    .slice(0, 12);
}

export interface EliteParlay {
  name: string;
  profile: "conservative" | "balanced" | "higher_payout";
  legs: ParlayLeg[];
  analysis: ReturnType<typeof analyzeParlay>;
}

export interface ParlayFilters {
  legs?: number;
  sports?: string[];
  minGrade?: number;
  minAmerican?: number;
  maxAmerican?: number;
  risk?: "conservative" | "balanced" | "aggressive";
  marketType?: "props" | "game" | "both";
  mode?: "same" | "multi" | "either";
  sportsbook?: string;
}

function usableLegs(candidates: ParlayLeg[], filters: ParlayFilters): ParlayLeg[] {
  return candidates.filter((c) => {
    if (!c.verified || c.stale || !c.marketOpen || c.american == null || c.probability == null) return false;
    if (filters.sports?.length && c.sport && !filters.sports.includes(c.sport)) return false;
    if (filters.minGrade != null && (c.gradeScore ?? 0) < filters.minGrade) return false;
    if (filters.minAmerican != null && c.american < filters.minAmerican) return false;
    if (filters.maxAmerican != null && c.american > filters.maxAmerican) return false;
    if (filters.sportsbook && c.sportsbook && c.sportsbook !== filters.sportsbook) return false;
    if (filters.marketType === "props" && c.market && !c.market.includes("prop")) return false;
    if (filters.marketType === "game" && c.market && c.market.includes("prop")) return false;
    if (filters.risk === "conservative" && (c.probability ?? 0) < 0.55) return false;
    if (filters.risk === "aggressive" && (c.american ?? 0) < 100 && (c.probability ?? 0) < 0.5) return false;
    return true;
  });
}

function pickLegs(pool: ParlayLeg[], count: number, mode: ParlayFilters["mode"], rank: (a: ParlayLeg, b: ParlayLeg) => number): ParlayLeg[] | null {
  const sorted = [...pool].sort(rank);
  const chosen: ParlayLeg[] = [];
  for (const leg of sorted) {
    if (chosen.some((c) => c.id === leg.id)) continue;
    if (mode === "multi" && chosen.some((c) => c.eventId === leg.eventId)) continue;
    if (mode === "same" && chosen.length && chosen[0].eventId !== leg.eventId) continue;
    chosen.push(leg);
    if (chosen.length === count) return chosen;
  }
  return null;
}

function buildNamed(name: string, profile: EliteParlay["profile"], legs: ParlayLeg[] | null, needed: number): EliteParlay | { refused: true; name: string; reason: string } {
  if (!legs || legs.length < needed) {
    return {
      refused: true,
      name,
      reason: `Not enough qualified legs to build ${name}. Need ${needed} verified, modeled selections; weak legs are not used as filler.`,
    };
  }
  return { name, profile, legs, analysis: analyzeParlay(legs, 10) };
}

export function generateEliteParlays(candidates: ParlayLeg[], filters: ParlayFilters = {}) {
  const pool = usableLegs(candidates, filters);
  const requested = Math.max(2, Math.min(15, filters.legs ?? 3));
  const mode = filters.mode ?? "multi";
  const conservativeCount = Math.min(requested, 3);
  const balancedCount = requested;
  const higherCount = Math.min(15, requested + 1);

  const conservative = buildNamed(
    "PARLAY A — CONSERVATIVE",
    "conservative",
    pickLegs(pool, conservativeCount, mode, (a, b) => (b.probability ?? 0) - (a.probability ?? 0) || (b.gradeScore ?? 0) - (a.gradeScore ?? 0)),
    conservativeCount,
  );
  const balanced = buildNamed(
    "PARLAY B — BALANCED",
    "balanced",
    pickLegs(pool, balancedCount, mode, (a, b) => ((b.probability ?? 0) * 0.6 + (b.gradeScore ?? 0) / 250) - ((a.probability ?? 0) * 0.6 + (a.gradeScore ?? 0) / 250)),
    balancedCount,
  );
  const higherPayout = buildNamed(
    "PARLAY C — HIGHER PAYOUT",
    "higher_payout",
    pickLegs(pool, higherCount, mode, (a, b) => (b.american ?? -999) - (a.american ?? -999)),
    higherCount,
  );

  if (!("refused" in conservative) && !("refused" in balanced)) {
    const same = conservative.legs.map((l) => l.id).sort().join() === balanced.legs.map((l) => l.id).sort().join();
    const unused = pool.filter((leg) => !balanced.legs.some((row) => row.id === leg.id) && (mode !== "multi" || !balanced.legs.some((row) => row.eventId === leg.eventId)));
    if (same && unused.length) {
      const replacement = [...unused].sort((a, b) => (b.gradeScore ?? 0) - (a.gradeScore ?? 0) || (b.american ?? -999) - (a.american ?? -999))[0];
      const weakest = [...balanced.legs].sort((a, b) => (a.probability ?? 1) - (b.probability ?? 1))[0];
      const nextLegs = balanced.legs.map((leg) => (leg.id === weakest.id ? replacement : leg));
      balanced.legs = nextLegs;
      balanced.analysis = analyzeParlay(nextLegs, 10);
    }
  }

  return {
    availableQualifiedLegs: pool.length,
    conservative,
    balanced,
    higherPayout,
    refused: [conservative, balanced, higherPayout].every((row) => "refused" in row),
  };
}
