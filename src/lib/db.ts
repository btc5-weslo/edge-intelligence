import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = process.env.EDGE_DB_PATH || path.join(dir, "edge-intelligence.db");
  db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      ref TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      sport TEXT NOT NULL,
      event_id TEXT NOT NULL,
      event_name TEXT NOT NULL,
      market TEXT NOT NULL,
      selection TEXT NOT NULL,
      american REAL,
      model_prob REAL,
      ev_pct REAL,
      qualification TEXT NOT NULL,
      model_version TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      sources TEXT NOT NULL,
      outcome TEXT,
      closing_american REAL
    );
    CREATE TABLE IF NOT EXISTS bankroll (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      starting REAL NOT NULL,
      current REAL NOT NULL,
      unit_pct REAL NOT NULL,
      max_exposure_pct REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wagers (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      sport TEXT,
      event_name TEXT,
      market TEXT,
      selection TEXT,
      american REAL,
      stake REAL NOT NULL,
      result TEXT,
      pnl REAL
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      kind TEXT NOT NULL,
      sport TEXT,
      query TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS alert_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id TEXT,
      created_at TEXT NOT NULL,
      message TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saved_parlays (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS provider_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      ok INTEGER NOT NULL,
      message TEXT NOT NULL,
      latency_ms INTEGER,
      checked_at TEXT NOT NULL
    );
  `);
  const row = database.prepare("SELECT id FROM bankroll WHERE id = 1").get();
  if (!row) {
    database
      .prepare(
        "INSERT INTO bankroll (id, starting, current, unit_pct, max_exposure_pct, updated_at) VALUES (1, 1000, 1000, 1, 5, ?)",
      )
      .run(new Date().toISOString());
  }
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .run(key, value, new Date().toISOString());
}

export function saveSnapshot(kind: string, ref: string, payload: unknown) {
  getDb()
    .prepare("INSERT INTO snapshots (kind, ref, payload, created_at) VALUES (?, ?, ?, ?)")
    .run(kind, ref, JSON.stringify(payload), new Date().toISOString());
}

export function appendPrediction(row: {
  id: string;
  sport: string;
  eventId: string;
  eventName: string;
  market: string;
  selection: string;
  american: number | null;
  modelProb: number | null;
  evPct: number | null;
  qualification: string;
  snapshot: unknown;
  sources: unknown;
}) {
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO predictions
      (id, created_at, sport, event_id, event_name, market, selection, american, model_prob, ev_pct, qualification, model_version, snapshot, sources)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      row.id,
      new Date().toISOString(),
      row.sport,
      row.eventId,
      row.eventName,
      row.market,
      row.selection,
      row.american,
      row.modelProb,
      row.evPct,
      row.qualification,
      "ensemble-1.0",
      JSON.stringify(row.snapshot),
      JSON.stringify(row.sources),
    );
}

export function settlePrediction(id: string, outcome: string, closingAmerican: number | null) {
  getDb()
    .prepare("UPDATE predictions SET outcome = COALESCE(outcome, ?), closing_american = COALESCE(closing_american, ?) WHERE id = ?")
    .run(outcome, closingAmerican, id);
}
