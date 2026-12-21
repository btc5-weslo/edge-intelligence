import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { brierScore, logLoss, calibrationCurve, wilsonInterval } from "@/lib/calibration";
import { impliedProbability } from "@/lib/odds";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM predictions ORDER BY created_at DESC LIMIT 500").all() as {
    model_prob: number | null;
    outcome: string | null;
    american: number | null;
    closing_american: number | null;
    sport: string;
    market: string;
    qualification: string;
    ev_pct: number | null;
  }[];
  const settled = rows.filter((r) => r.outcome === "win" || r.outcome === "loss");
  const scored = settled
    .filter((r) => r.model_prob != null)
    .map((r) => ({ p: r.model_prob as number, outcome: (r.outcome === "win" ? 1 : 0) as 0 | 1 }));
  const wins = settled.filter((r) => r.outcome === "win").length;
  const clvRows = settled.filter((r) => r.american != null && r.closing_american != null);
  const clv =
    clvRows.length > 0
      ? clvRows.reduce((s, r) => s + (impliedProbability(r.closing_american as number) - impliedProbability(r.american as number)), 0) /
        clvRows.length
      : null;
  return NextResponse.json({
    predictions: rows,
    performance: {
      sample: settled.length,
      winRate: settled.length ? wins / settled.length : null,
      interval: wilsonInterval(wins, settled.length),
      brier: brierScore(scored),
      logLoss: logLoss(scored),
      calibration: calibrationCurve(scored, 8),
      clv,
      note:
        settled.length < 50
          ? "Sample is too small for profitability or calibration claims."
          : "Metrics are computed only from settled ledger rows.",
    },
  });
}
