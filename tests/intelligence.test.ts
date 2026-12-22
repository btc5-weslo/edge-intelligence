import { describe, expect, it } from "vitest";
import { analyzeEvent } from "../src/lib/intelligence";
import { SportEvent } from "../src/lib/types";

const event: SportEvent = {
  id: "nfl:1",
  providerEventId: "1",
  sport: "nfl",
  league: "NFL",
  name: "Away at Home",
  startTime: "2026-12-21T18:00:00Z",
  status: "scheduled",
  statusDetail: "Scheduled",
    home: { id: "h", name: "Home", abbr: "HOM", score: null, record: "10-3", winner: null },
    away: { id: "a", name: "Away", abbr: "AWY", score: null, record: "8-5", winner: null },
  venue: "Test Stadium",
  venueCity: "X",
  venueState: "Y",
  venueLat: null,
  venueLon: null,
  indoor: false,
  markets: [
    { sportsbook: "TestBook", market: "moneyline", selection: "home", american: -200, line: null, openAmerican: -180, openLine: null },
    { sportsbook: "TestBook", market: "moneyline", selection: "away", american: 170, line: null, openAmerican: 160, openLine: null },
  ],
  provenance: {
    provider: "test",
    sourceRef: "fixture",
    retrievedAt: new Date().toISOString(),
    lastVerifiedAt: new Date().toISOString(),
    freshness: "fresh",
    quality: 0.9,
    timezone: "UTC",
  },
};

describe("event intelligence", () => {
  it("never invents a price and can return NO BET", () => {
    const noOdds = analyzeEvent({ ...event, markets: [] }, []);
    expect(noOdds.every((o) => o.american == null)).toBe(true);
    expect(noOdds.every((o) => o.qualification === "no_bet")).toBe(true);
  });

  it("emits model probabilities distinct from implied market prices", () => {
    const rows = analyzeEvent(event, []);
    const home = rows.find((r) => r.market === "moneyline" && r.selection === "Home");
    expect(home?.modelProb).toBeGreaterThan(0.5);
    expect(home?.impliedProb).toBeCloseTo(200 / 300, 5);
    expect(home?.noVigProb).not.toBeNull();
    expect(home?.grade).toBeTruthy();
    expect(home?.gradeScore).toBeGreaterThanOrEqual(0);
    expect(home?.supportingAnalysis).toBeTruthy();
    const total = rows.find((r) => r.market === "total");
    if (total) expect(total.modelProb).toBeNull();
  });

  it("refuses to qualify huge model-market gaps as edges", () => {
    const rows = analyzeEvent(
      {
        ...event,
        markets: [
          { sportsbook: "TestBook", market: "moneyline", selection: "home", american: -700, line: null, openAmerican: -700, openLine: null },
          { sportsbook: "TestBook", market: "moneyline", selection: "away", american: 500, line: null, openAmerican: 500, openLine: null },
        ],
      },
      [],
    );
    expect(rows.every((o) => o.qualification === "no_bet" || o.qualification === "watchlist")).toBe(true);
  });
});
