"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";
import { Empty, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

type Opp = { id: string; eventId: string; selection: string; eventName: string; american: number | null; modelProb: number | null; verifiedAt: string | null; freshness: string; qualification: string };
type Leg = { id: string; eventId: string; label: string; american: number | null; probability: number | null; verified: boolean; stale: boolean; marketOpen: boolean };

export default function ParlayPage() {
  const [board, setBoard] = useState<Opp[]>([]);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);
  const [optimized, setOptimized] = useState<Array<{ legs: Leg[]; analysis: { jointProbability: number | null; evPct: number | null; combinedAmerican: number | null } }>>([]);
  const [objective, setObjective] = useState("balanced");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ ranked: Opp[] }>("/api/slate")
      .then((d) => setBoard(d.ranked.filter((r) => r.american != null && r.qualification !== "no_bet" && r.modelProb != null)))
      .catch((e) => setError(e.message));
  }, []);

  async function recalc(next: Leg[]) {
    setLegs(next);
    if (next.length >= 2) setAnalysis(await postJson("/api/tools", { action: "parlay", legs: next, stake: 10 }));
    else setAnalysis(null);
  }

  function add(row: Opp) {
    if (legs.some((l) => l.id === row.id)) return;
    if (legs.some((l) => l.eventId === row.eventId)) {
      setError("Same-game legs are rejected because correlation is unmodeled.");
      return;
    }
    setError(null);
    recalc([
      ...legs,
      {
        id: row.id,
        eventId: row.eventId,
        label: `${row.selection} · ${row.eventName}`,
        american: row.american,
        probability: row.modelProb,
        verified: Boolean(row.verifiedAt),
        stale: row.freshness === "stale",
        marketOpen: true,
      },
    ]);
  }

  if (error) return <Empty title="Parlay Lab unavailable" detail={error} />;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Parlay Lab</h1>
      <p className="muted text-sm">Same-game combinations are rejected as unmodeled correlation. Optimization uses verified prices only.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Available verified selections</h2>
          <div className="max-h-[520px] space-y-2 overflow-auto">
            {board.length === 0 && <p className="muted text-sm">No qualified selections are available for parlay construction. NO BET rows stay off this board.</p>}
            {board.slice(0, 40).map((row) => (
              <button key={row.id} className="ghost w-full text-left" onClick={() => add(row)}>
                {row.selection} · {fmtOdds(row.american)} · {fmtPct(row.modelProb)}
                <div className="muted text-xs">{row.eventName}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="panel p-4">
            <h2 className="mb-3 font-semibold">Ticket</h2>
            {legs.length === 0 && <p className="muted text-sm">Add legs from the board.</p>}
            {legs.map((leg) => (
              <div key={leg.id} className="mb-2 flex items-center justify-between gap-2 text-sm">
                <span>{leg.label}</span>
                <button className="ghost" onClick={() => recalc(legs.filter((l) => l.id !== leg.id))}>Remove</button>
              </div>
            ))}
            {analysis && (
              <div className="mt-3 space-y-1 text-sm">
                <div>Combined odds: {fmtOdds(analysis.combinedAmerican as number)}</div>
                <div>Joint probability: {analysis.jointProbability == null ? "Insufficiently modeled" : fmtPct(analysis.jointProbability as number)}</div>
                <div>EV: {fmtNum(analysis.evPct as number)}%</div>
                <div>Payout on 10: {fmtNum(analysis.payout as number, 2)}</div>
                {(analysis.rejected as boolean) && <p className="yellow">{(analysis.reasons as string[]).join(" ")}</p>}
              </div>
            )}
          </div>
          <div className="panel p-4">
            <h2 className="mb-3 font-semibold">Optimizer</h2>
            <div className="flex gap-2">
              <select value={objective} onChange={(e) => setObjective(e.target.value)}>
                <option value="probability">Probability-focused</option>
                <option value="balanced">Balanced</option>
                <option value="ev">Expected-value-focused</option>
              </select>
              <button
                className="primary"
                onClick={async () => {
                  const rows = await postJson<typeof optimized>("/api/tools", { action: "optimize", legs: 2, objective });
                  setOptimized(rows);
                }}
              >
                Generate
              </button>
            </div>
            <div className="mt-3 space-y-2 text-sm">
              {optimized.length === 0 && <p className="muted">No qualified combinations. The optimizer will not build parlays from NO BET legs.</p>}
              {optimized.map((row, idx) => (
                <div key={idx} className="rounded-lg border border-[#243041] p-2">
                  {row.legs.map((l) => l.label).join(" + ")}
                  <div className="muted text-xs">Joint {fmtPct(row.analysis.jointProbability)} · EV {fmtNum(row.analysis.evPct)}% · {fmtOdds(row.analysis.combinedAmerican)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
