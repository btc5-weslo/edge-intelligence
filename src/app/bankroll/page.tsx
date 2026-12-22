"use client";

import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getJson, postJson } from "@/lib/client";
import { fmtNum, fmtPct } from "@/components/ui";

export default function BankrollPage() {
  const [data, setData] = useState<{
    bankroll: { starting: number; current: number; unit_pct: number; max_exposure_pct: number };
    wagers: Array<{ id: string; selection: string | null; stake: number; result: string | null; pnl: number | null }>;
    summary: { settled: number; winRate: number | null; profit: number; roi: number | null };
  } | null>(null);
  const [stake, setStake] = useState("10");
  const [selection, setSelection] = useState("Manual wager");
  const [american, setAmerican] = useState("-110");
  const [sim, setSim] = useState<{ ruin: { ruinRate: number; median: number }; path: number[] } | null>(null);

  async function reload() {
    setData(await getJson("/api/bankroll"));
  }
  useEffect(() => {
    reload().catch(() => undefined);
  }, []);

  if (!data) return <div className="muted">Loading bankroll…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Betting History</h1>
      <p className="muted text-sm">Default staking is conservative. Do not increase stakes to recover losses.</p>
      <div className="grid gap-3 md:grid-cols-4">
        <div className="panel p-4"><div className="muted text-xs">Current</div><div className="text-2xl">{fmtNum(data.bankroll.current, 2)}</div></div>
        <div className="panel p-4"><div className="muted text-xs">Starting</div><div className="text-2xl">{fmtNum(data.bankroll.starting, 2)}</div></div>
        <div className="panel p-4"><div className="muted text-xs">Unit %</div><div className="text-2xl">{fmtNum(data.bankroll.unit_pct, 2)}</div></div>
        <div className="panel p-4"><div className="muted text-xs">ROI</div><div className="text-2xl">{fmtPct(data.summary.roi)}</div></div>
      </div>
      <div className="panel grid gap-3 p-4 md:grid-cols-4">
        <input value={selection} onChange={(e) => setSelection(e.target.value)} />
        <input value={american} onChange={(e) => setAmerican(e.target.value)} />
        <input value={stake} onChange={(e) => setStake(e.target.value)} />
        <button className="primary" onClick={async () => { await postJson("/api/bankroll", { action: "wager", selection, american: Number(american), stake: Number(stake), market: "manual" }); await reload(); }}>Record wager</button>
      </div>
      <div className="panel p-4">
        <h2 className="mb-3 font-semibold">Wagers</h2>
        {data.wagers.map((w) => (
          <div key={w.id} className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{w.selection} · stake {w.stake} · {w.result || "open"} · PnL {w.pnl ?? "—"}</span>
            {!w.result && (
              <span className="flex gap-2">
                <button className="ghost" onClick={async () => { await postJson("/api/bankroll", { action: "settle", id: w.id, result: "win" }); await reload(); }}>Win</button>
                <button className="ghost" onClick={async () => { await postJson("/api/bankroll", { action: "settle", id: w.id, result: "loss" }); await reload(); }}>Loss</button>
                <button className="ghost" onClick={async () => { await postJson("/api/bankroll", { action: "settle", id: w.id, result: "push" }); await reload(); }}>Push</button>
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="panel p-4">
        <h2 className="font-semibold">Risk of ruin and variance</h2>
        <button className="primary mt-3" onClick={async () => setSim(await postJson("/api/tools", { action: "simulate", pWin: 0.52, american: -110, bankrollUnits: 50, unit: 1, bets: 200 }))}>Run simulation</button>
        {sim && (
          <>
            <p className="mt-3 text-sm">Ruin rate {fmtPct(sim.ruin.ruinRate)} · median ending {fmtNum(sim.ruin.median, 1)} units. This is a variance illustration, not a forecast of your results.</p>
            <div className="mt-3 h-56">
              <ResponsiveContainer>
                <LineChart data={sim.path.map((v, i) => ({ i, v }))}>
                  <XAxis dataKey="i" hide />
                  <YAxis stroke="#93a0b5" />
                  <Tooltip />
                  <Line type="monotone" dataKey="v" stroke="#3dff9a" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
