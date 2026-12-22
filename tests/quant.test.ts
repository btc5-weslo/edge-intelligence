import { describe, expect, it } from "vitest";
import {
  americanToDecimal,
  decimalToAmerican,
  expectedValue,
  impliedProbability,
  noVigTwoWay,
  parlayDecimal,
  payout,
} from "../src/lib/odds";
import { brierScore, calibrationCurve, logLoss, wilsonInterval } from "../src/lib/calibration";
import { fractionalKelly, kellyFraction, riskOfRuin } from "../src/lib/bankroll";
import { analyzeParlay } from "../src/lib/parlay";
import { disagreement, eloExpected, ensemble, poissonMatchProbs, poissonPmf } from "../src/lib/models";
import { twoWayArb } from "../src/lib/arb";
import { freshnessFor } from "../src/lib/http";

describe("odds conversion", () => {
  it("converts American favorites and dogs", () => {
    expect(americanToDecimal(-110)).toBeCloseTo(1.909090, 5);
    expect(americanToDecimal(150)).toBeCloseTo(2.5, 8);
    expect(decimalToAmerican(2.5)).toBeCloseTo(150, 8);
    expect(decimalToAmerican(1.909090909)).toBeCloseTo(-110, 4);
  });

  it("computes implied probability from the spec formulas", () => {
    expect(impliedProbability(150)).toBeCloseTo(100 / 250, 10);
    expect(impliedProbability(-200)).toBeCloseTo(200 / 300, 10);
    expect(impliedProbability(2.5, "decimal")).toBeCloseTo(0.4, 10);
  });

  it("rejects invalid American odds", () => {
    expect(() => impliedProbability(0)).toThrow();
    expect(() => impliedProbability(50)).toThrow();
  });
});

describe("no-vig and EV", () => {
  it("removes vig from a two-way market", () => {
    const fair = noVigTwoWay(-110, -110);
    expect(fair.a).toBeCloseTo(0.5, 8);
    expect(fair.overround).toBeGreaterThan(0);
  });

  it("computes EV as a percent of stake", () => {
    const ev = expectedValue(0.55, -110, 1);
    expect(ev.evPct).toBeCloseTo((0.55 * (americanToDecimal(-110) - 1) - 0.45) * 100, 8);
    expect(expectedValue(0.4, -110).evPct).toBeLessThan(0);
  });

  it("computes payouts", () => {
    expect(payout(10, 150).profit).toBeCloseTo(15, 8);
  });
});

describe("parlays", () => {
  it("multiplies decimal prices", () => {
    expect(parlayDecimal([-110, -110])).toBeCloseTo(americanToDecimal(-110) ** 2, 8);
  });

  it("haircuts correlated same-game legs instead of assuming independence", () => {
    const result = analyzeParlay([
      { id: "1", eventId: "g1", label: "A ML", american: -120, probability: 0.55, verified: true, stale: false, marketOpen: true },
      { id: "2", eventId: "g1", label: "A -3", american: -110, probability: 0.52, verified: true, stale: false, marketOpen: true },
    ]);
    expect(result.rejected).toBe(false);
    expect(result.correlation.level).toBe("material");
    expect(result.jointProbability).toBeLessThan(0.55 * 0.52);
    expect(result.independentJoint).toBeCloseTo(0.55 * 0.52, 8);
  });

  it("computes independent joint probability for cross-game legs", () => {
    const result = analyzeParlay([
      { id: "1", eventId: "g1", label: "A", american: -110, probability: 0.55, verified: true, stale: false, marketOpen: true },
      { id: "2", eventId: "g2", label: "B", american: -110, probability: 0.52, verified: true, stale: false, marketOpen: true },
    ]);
    expect(result.rejected).toBe(false);
    expect(result.jointProbability).toBeCloseTo(0.55 * 0.52, 8);
  });
});

describe("models", () => {
  it("gives equal Elo teams 50% without home advantage", () => {
    expect(eloExpected(1500, 1500, 0)).toBeCloseTo(0.5, 8);
  });

  it("computes Poisson pmf and soccer draw mass", () => {
    expect(poissonPmf(0, 1)).toBeCloseTo(Math.exp(-1), 8);
    const match = poissonMatchProbs(1.3, 1.1);
    expect(match.home + match.draw + match.away).toBeCloseTo(1, 6);
    expect(match.draw).toBeGreaterThan(0.2);
  });

  it("penalizes model disagreement instead of blindly averaging", () => {
    const tight = ensemble([
      { name: "elo", probability: 0.61, notes: "" },
      { name: "poisson", probability: 0.6, notes: "" },
    ]);
    const wide = ensemble([
      { name: "elo", probability: 0.8, notes: "" },
      { name: "poisson", probability: 0.52, notes: "" },
    ]);
    expect(wide.disagreement).toBeGreaterThan(tight.disagreement);
    expect(Math.abs(wide.probability - 0.5)).toBeLessThan(Math.abs(0.66 - 0.5));
    expect(disagreement([0.8, 0.52])).toBeGreaterThan(0.1);
  });
});

describe("bankroll and calibration", () => {
  it("computes Kelly and stays conservative with fractional staking", () => {
    expect(kellyFraction(0.55, -110)).toBeGreaterThan(0);
    const sized = fractionalKelly(0.55, -110, 0.25, 0.02);
    expect(sized.recommended).toBeLessThanOrEqual(0.02);
    expect(sized.recommended).toBeLessThan(sized.full);
  });

  it("estimates risk of ruin with a seeded generator", () => {
    let seed = 1;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const result = riskOfRuin({
      bankrollUnits: 20,
      unit: 1,
      pWin: 0.45,
      americanOdds: -110,
      bets: 80,
      trials: 200,
      rng,
    });
    expect(result.ruinRate).toBeGreaterThan(0);
    expect(result.median).toBeGreaterThan(0);
  });

  it("scores Brier, log loss, and calibration bins", () => {
    const rows = [
      { p: 0.7, outcome: 1 as const },
      { p: 0.7, outcome: 0 as const },
      { p: 0.2, outcome: 0 as const },
    ];
    expect(brierScore(rows)).toBeGreaterThan(0);
    expect(logLoss(rows)).toBeGreaterThan(0);
    expect(calibrationCurve(rows, 5).some((b) => b.count > 0)).toBe(true);
    expect(wilsonInterval(7, 10)?.lo).toBeLessThan(0.7);
  });
});

describe("arbitrage and freshness", () => {
  it("detects a true two-way arb only when implied probabilities sum below 1", () => {
    expect(twoWayArb(-110, -110).exists).toBe(false);
    expect(twoWayArb(120, 120).exists).toBe(true);
  });

  it("flags stale odds", () => {
    const old = new Date(Date.now() - 3 * 3600_000).toISOString();
    expect(freshnessFor(old, "odds")).toBe("stale");
    expect(freshnessFor(new Date().toISOString(), "odds")).toBe("fresh");
  });
});
