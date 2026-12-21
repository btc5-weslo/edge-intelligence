import { americanToDecimal, decimalToAmerican, expectedValue, parlayDecimal } from "./odds";

export interface ParlayLeg {
  id: string;
  eventId: string;
  label: string;
  american: number | null;
  probability: number | null;
  verified: boolean;
  stale: boolean;
  marketOpen: boolean;
}

export interface CorrelationNote {
  level: "none" | "low" | "material" | "unmodeled";
  message: string;
}

export function detectCorrelation(legs: ParlayLeg[]): CorrelationNote {
  const byEvent = new Map<string, number>();
  for (const leg of legs) byEvent.set(leg.eventId, (byEvent.get(leg.eventId) || 0) + 1);
  const sameGame = [...byEvent.values()].some((n) => n > 1);
  if (!sameGame) return { level: "none", message: "Legs are from different events; independence is a working assumption, not a guarantee." };
  return {
    level: "unmodeled",
    message: "Same-game legs are correlated. Joint probability is not treated as independent and is marked insufficiently modeled unless a joint simulation is available.",
  };
}

export function analyzeParlay(legs: ParlayLeg[], stake = 1) {
  const reasons: string[] = [];
  if (legs.length < 2) reasons.push("A parlay requires at least two legs.");
  const ids = new Set(legs.map((l) => l.id));
  if (ids.size !== legs.length) reasons.push("Duplicate legs are not allowed.");
  if (legs.some((l) => !l.verified)) reasons.push("One or more selections are unverified.");
  if (legs.some((l) => l.stale)) reasons.push("One or more prices are stale.");
  if (legs.some((l) => !l.marketOpen)) reasons.push("One or more markets are closed or suspended.");
  if (legs.some((l) => l.american == null)) reasons.push("One or more legs have no verified price.");
  if (legs.some((l) => l.probability == null)) reasons.push("One or more legs have no model probability.");

  const correlation = detectCorrelation(legs);
  if (correlation.level === "unmodeled") reasons.push(correlation.message);

  const priced = legs.every((l) => l.american != null);
  const modeled = legs.every((l) => l.probability != null);
  const decimal = priced ? parlayDecimal(legs.map((l) => l.american as number)) : null;
  const independentJoint = modeled ? legs.reduce((p, l) => p * (l.probability as number), 1) : null;
  const jointProbability =
    correlation.level === "unmodeled" || independentJoint == null ? null : independentJoint;
  const ev =
    jointProbability != null && decimal != null
      ? expectedValue(jointProbability, decimalToAmerican(decimal), stake)
      : null;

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
    weakest:
      modeled
        ? [...legs].sort((a, b) => (a.probability ?? 1) - (b.probability ?? 1))[0]
        : null,
    bookMargin:
      priced && independentJoint != null && decimal != null
        ? legs.reduce((s, l) => s + 1 / americanToDecimal(l.american as number), 0) / legs.length - independentJoint
        : null,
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
  const usable = candidates.filter(
    (c) => c.verified && !c.stale && c.marketOpen && c.american != null && c.probability != null,
  );
  const combos: ParlayLeg[][] = [];
  const k = Math.max(2, Math.min(opts.legs, 5));
  const pool = usable.slice(0, 16);
  const rec = (start: number, acc: ParlayLeg[]) => {
    if (acc.length === k) {
      combos.push([...acc]);
      return;
    }
    for (let i = start; i < pool.length; i++) rec(i + 1, [...acc, pool[i]]);
  };
  rec(0, []);

  return combos
    .map((legs) => ({ legs, analysis: analyzeParlay(legs) }))
    .filter((row) => !row.analysis.rejected && row.analysis.jointProbability != null)
    .filter((row) => (opts.minProb == null ? true : (row.analysis.jointProbability as number) >= opts.minProb))
    .filter((row) => (opts.minDecimal == null ? true : (row.analysis.combinedDecimal as number) >= opts.minDecimal))
    .filter((row) => (opts.maxDecimal == null ? true : (row.analysis.combinedDecimal as number) <= opts.maxDecimal))
    .sort((a, b) => {
      if (opts.objective === "probability") {
        return (b.analysis.jointProbability ?? 0) - (a.analysis.jointProbability ?? 0);
      }
      if (opts.objective === "ev") return (b.analysis.evPct ?? -999) - (a.analysis.evPct ?? -999);
      const score = (row: typeof a) =>
        (row.analysis.jointProbability ?? 0) * 0.55 + Math.max(0, (row.analysis.evPct ?? 0) / 100) * 0.45;
      return score(b) - score(a);
    })
    .slice(0, 12);
}
