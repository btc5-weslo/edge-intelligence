import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { roi } from "@/lib/bankroll";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const bankroll = db.prepare("SELECT * FROM bankroll WHERE id = 1").get();
  const wagers = db.prepare("SELECT * FROM wagers ORDER BY created_at DESC").all() as {
    stake: number;
    pnl: number | null;
    result: string | null;
    sport: string | null;
  }[];
  const settled = wagers.filter((w) => w.result);
  const stakes = settled.reduce((s, w) => s + w.stake, 0);
  const profit = settled.reduce((s, w) => s + (w.pnl || 0), 0);
  const wins = settled.filter((w) => w.result === "win").length;
  return NextResponse.json({
    bankroll,
    wagers,
    summary: {
      settled: settled.length,
      wins,
      winRate: settled.length ? wins / settled.length : null,
      stakes,
      profit,
      roi: roi(profit, stakes),
    },
  });
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = (await req.json()) as Record<string, unknown>;
  if (body.action === "configure") {
    db.prepare("UPDATE bankroll SET starting = ?, current = ?, unit_pct = ?, max_exposure_pct = ?, updated_at = ? WHERE id = 1").run(
      Number(body.starting),
      Number(body.current),
      Number(body.unitPct),
      Number(body.maxExposurePct),
      new Date().toISOString(),
    );
    return NextResponse.json({ ok: true });
  }
  if (body.action === "wager") {
    const id = `w-${Date.now()}`;
    db.prepare(
      "INSERT INTO wagers (id, created_at, sport, event_name, market, selection, american, stake, result, pnl) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      new Date().toISOString(),
      body.sport || null,
      body.eventName || null,
      body.market || null,
      body.selection || null,
      body.american != null ? Number(body.american) : null,
      Number(body.stake),
      null,
      null,
    );
    db.prepare("UPDATE bankroll SET current = current - ?, updated_at = ? WHERE id = 1").run(Number(body.stake), new Date().toISOString());
    return NextResponse.json({ ok: true, id });
  }
  if (body.action === "settle") {
    const wager = db.prepare("SELECT * FROM wagers WHERE id = ?").get(String(body.id)) as
      | { stake: number; american: number | null; result: string | null }
      | undefined;
    if (!wager || wager.result) return NextResponse.json({ error: "Wager not found or already settled" }, { status: 400 });
    const result = String(body.result);
    let pnl = 0;
    if (result === "win" && wager.american != null) {
      const decimal = wager.american > 0 ? 1 + wager.american / 100 : 1 + 100 / Math.abs(wager.american);
      pnl = wager.stake * (decimal - 1);
      db.prepare("UPDATE bankroll SET current = current + ?, updated_at = ? WHERE id = 1").run(wager.stake + pnl, new Date().toISOString());
    } else if (result === "push") {
      pnl = 0;
      db.prepare("UPDATE bankroll SET current = current + ?, updated_at = ? WHERE id = 1").run(wager.stake, new Date().toISOString());
    } else {
      pnl = -wager.stake;
    }
    db.prepare("UPDATE wagers SET result = ?, pnl = ? WHERE id = ?").run(result, pnl, String(body.id));
    return NextResponse.json({ ok: true, pnl });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
