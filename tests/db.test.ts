import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, describe, expect, it } from "vitest";

const dbFile = path.join(os.tmpdir(), `edge-test-${Date.now()}.db`);
process.env.EDGE_DB_PATH = dbFile;

describe("sqlite persistence", () => {
  it("creates schema, stores settings, and appends immutable predictions", async () => {
    const { getDb, setSetting, getSetting, appendPrediction } = await import("../src/lib/db");
    const db = getDb();
    setSetting("ODDS_API_KEY", "test-key");
    expect(getSetting("ODDS_API_KEY")).toBe("test-key");
    appendPrediction({
      id: "pred-1",
      sport: "nba",
      eventId: "nba:1",
      eventName: "A at B",
      market: "moneyline",
      selection: "B",
      american: -120,
      modelProb: 0.58,
      evPct: 2.1,
      qualification: "moderate",
      snapshot: { note: "original" },
      sources: { provider: "test" },
    });
    appendPrediction({
      id: "pred-1",
      sport: "nba",
      eventId: "nba:1",
      eventName: "A at B",
      market: "moneyline",
      selection: "B",
      american: 150,
      modelProb: 0.4,
      evPct: 9,
      qualification: "premium",
      snapshot: { note: "rewrite attempt" },
      sources: { provider: "test" },
    });
    const row = db.prepare("SELECT american, qualification FROM predictions WHERE id = ?").get("pred-1") as {
      american: number;
      qualification: string;
    };
    expect(row.american).toBe(-120);
    expect(row.qualification).toBe("moderate");
  });
});

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = dbFile + suffix;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});
