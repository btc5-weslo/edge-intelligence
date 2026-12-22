import { describe, expect, it } from "vitest";
import { analyticalScore, letterGrade } from "../src/lib/grading";
import { analyzeParlay, generateEliteParlays, ParlayLeg } from "../src/lib/parlay";

function leg(id: string, eventId: string, probability: number, american: number, gradeScore = 72): ParlayLeg {
  return {
    id,
    eventId,
    label: id,
    american,
    probability,
    verified: true,
    stale: false,
    marketOpen: true,
    sport: "nba",
    market: "moneyline",
    gradeScore,
    grade: letterGrade(gradeScore),
  };
}

describe("A+ to F grading scale", () => {
  it("maps scores onto the required letter bands without inflation", () => {
    expect(letterGrade(100)).toBe("A+");
    expect(letterGrade(95)).toBe("A+");
    expect(letterGrade(94)).toBe("A");
    expect(letterGrade(90)).toBe("A");
    expect(letterGrade(89)).toBe("A-");
    expect(letterGrade(85)).toBe("A-");
    expect(letterGrade(84)).toBe("B+");
    expect(letterGrade(80)).toBe("B+");
    expect(letterGrade(79)).toBe("B");
    expect(letterGrade(75)).toBe("B");
    expect(letterGrade(74)).toBe("B-");
    expect(letterGrade(70)).toBe("B-");
    expect(letterGrade(69)).toBe("C+");
    expect(letterGrade(65)).toBe("C+");
    expect(letterGrade(64)).toBe("C");
    expect(letterGrade(60)).toBe("C");
    expect(letterGrade(59)).toBe("D");
    expect(letterGrade(50)).toBe("D");
    expect(letterGrade(49)).toBe("F");
    expect(letterGrade(0)).toBe("F");
  });

  it("caps unqualified and watchlist scores below inflated grades", () => {
    expect(analyticalScore({
      qualification: "no_bet",
      dataQuality: 1,
      disagreement: 0,
      modelProb: 0.9,
      evPct: 8,
      verified: true,
      sampleGames: 40,
      injuryFlags: 0,
    })).toBeLessThan(50);
    expect(analyticalScore({
      qualification: "watchlist",
      dataQuality: 1,
      disagreement: 0,
      modelProb: 0.8,
      evPct: 6,
      verified: true,
      sampleGames: 40,
      injuryFlags: 0,
    })).toBeLessThan(70);
  });
});

describe("2-15 leg Parlay A/B/C generator", () => {
  const pool = Array.from({ length: 15 }, (_, i) =>
    leg(`L${i + 1}`, `g${i + 1}`, 0.62 - i * 0.01, i < 8 ? -180 + i * 10 : 120 + i * 8, 80 - i),
  );

  it("builds conservative, balanced, and higher-payout tickets from qualified legs", () => {
    const generated = generateEliteParlays(pool, { legs: 3, mode: "multi" });
    expect(generated.refused).toBe(false);
    expect("legs" in generated.conservative && generated.conservative.legs).toHaveLength(3);
    expect("legs" in generated.balanced && generated.balanced.legs).toHaveLength(3);
    expect("legs" in generated.higherPayout && generated.higherPayout.legs).toHaveLength(4);
    if ("legs" in generated.conservative && "legs" in generated.balanced) {
      expect(generated.balanced.legs.map((l) => l.id).sort().join()).not.toBe(generated.conservative.legs.map((l) => l.id).sort().join());
    }
    if ("analysis" in generated.conservative) {
      expect(generated.conservative.analysis.combinedDecimal).toBeGreaterThan(1);
      expect(generated.conservative.analysis.correlation.message).toMatch(/different events|correlated/i);
    }
  });

  it("supports a 15-leg ticket and refuses a 16th leg", () => {
    const fifteen = analyzeParlay(pool, 10);
    expect(fifteen.rejected).toBe(false);
    expect(fifteen.legs).toBe(15);
    expect(fifteen.jointProbability).toBeGreaterThan(0);
    const sixteen = analyzeParlay([...pool, leg("L16", "g16", 0.5, -110)], 10);
    expect(sixteen.rejected).toBe(true);
    expect(sixteen.reasons.join(" ")).toMatch(/15 legs/);
  });

  it("refuses to pad parlays when too few qualified legs exist", () => {
    const generated = generateEliteParlays(pool.slice(0, 1), { legs: 3 });
    expect(generated.refused).toBe(true);
    expect("reason" in generated.conservative && generated.conservative.reason).toMatch(/Not enough qualified legs/);
  });

  it("discloses same-game correlation instead of multiplying blindly", () => {
    const same = analyzeParlay([
      leg("A", "same", 0.58, -130),
      leg("B", "same", 0.54, -110),
    ]);
    expect(same.correlation.level).toBe("material");
    expect(same.correlation.message).toMatch(/correlated/i);
    expect(same.jointProbability).toBeLessThan(same.independentJoint ?? 1);
  });
});
