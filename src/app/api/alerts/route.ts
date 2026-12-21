import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { buildIntelligence } from "@/lib/intelligence";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const alerts = db.prepare("SELECT * FROM alerts ORDER BY created_at DESC").all();
  const events = db.prepare("SELECT * FROM alert_events ORDER BY created_at DESC LIMIT 50").all();
  return NextResponse.json({ alerts, events });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = (await req.json()) as Record<string, unknown>;
  if (body.action === "create") {
    const id = `a-${Date.now()}`;
    db.prepare("INSERT INTO alerts (id, created_at, kind, sport, query, active) VALUES (?, ?, ?, ?, ?, 1)").run(
      id,
      new Date().toISOString(),
      String(body.kind || "odds"),
      body.sport ? String(body.sport) : null,
      String(body.query || ""),
    );
    return NextResponse.json({ ok: true, id });
  }
  if (body.action === "scan") {
    const intel = await buildIntelligence();
    const alerts = db.prepare("SELECT * FROM alerts WHERE active = 1").all() as { id: string; kind: string; sport: string | null; query: string }[];
    const fired: string[] = [];
    for (const alert of alerts) {
      if (alert.kind === "injury") {
        const hits = intel.injuries.filter(
          (i) => (!alert.sport || i.sport === alert.sport) && `${i.athlete} ${i.team} ${i.status}`.toLowerCase().includes(alert.query.toLowerCase()),
        );
        if (hits.length) {
          const message = `${hits.length} injury matches for "${alert.query}": ${hits[0].athlete} ${hits[0].status}`;
          db.prepare("INSERT INTO alert_events (alert_id, created_at, message) VALUES (?, ?, ?)").run(alert.id, new Date().toISOString(), message);
          fired.push(message);
        }
      }
      if (alert.kind === "odds") {
        const hits = intel.events.filter((e) => (!alert.sport || e.sport === alert.sport) && e.name.toLowerCase().includes(alert.query.toLowerCase()));
        for (const event of hits) {
          const moved = event.markets.find((m) => m.openAmerican != null && m.american != null && Math.abs(m.american - m.openAmerican) >= 10);
          if (moved) {
            const message = `${event.name}: ${moved.selection} ${moved.market} moved ${moved.openAmerican} → ${moved.american}`;
            db.prepare("INSERT INTO alert_events (alert_id, created_at, message) VALUES (?, ?, ?)").run(alert.id, new Date().toISOString(), message);
            fired.push(message);
          }
        }
      }
    }
    return NextResponse.json({ fired });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
