"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getJson } from "@/lib/client";
import { QualBadge, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

export default function LedgerPage() {
  const [data, setData] = useState<{
    predictions: Array<{ id: string; created_at: string; event_name: string; selection: string; american: number | null; model_prob: number | null; ev_pct: number | null; qualification: string; outcome: string | null }>;
    performance: { sample: number; winRate: number | null; brier: number | null; logLoss: number | null; clv: number | null; note: string; calibration: Array<{ bin: string; predicted: number; observed: number; count: number }> };
  } | null>(null);

  useEffect(() => {
    getJson<typeof data>("/api/ledger").then(setData).catch(() => undefined);
  }, []);

  if (!data) return <div className="muted">Loading ledger…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Prediction ledger and performance</h1>
      <p className="muted text-sm">Historical recommendations are append-only. Original odds are never rewritten. Early rows can reflect a prior model version and are not deleted.</p>
      <div className="grid gap-3 md:grid-cols-4">
        <div className="panel p-4"><div className="muted text-xs">Settled sample</div><div className="text-2xl">{data.performance.sample}</div></div>
        <div className="panel p-4"><div className="muted text-xs">Win rate</div><div className="text-2xl">{fmtPct(data.performance.winRate)}</div></div>
        <div className="panel p-4"><div className="muted text-xs">Brier</div><div className="text-2xl">{fmtNum(data.performance.brier, 3)}</div></div>
        <div className="panel p-4"><div className="muted text-xs">Log loss</div><div className="text-2xl">{fmtNum(data.performance.logLoss, 3)}</div></div>
      </div>
      <p className="yellow text-sm">{data.performance.note}</p>
      <div className="panel h-64 p-4">
        <ResponsiveContainer>
          <BarChart data={data.performance.calibration}>
            <XAxis dataKey="bin" stroke="#93a0b5" />
            <YAxis stroke="#93a0b5" />
            <Tooltip />
            <Bar dataKey="observed" fill="#3dff9a" />
            <Bar dataKey="predicted" fill="#6ea8ff" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="panel overflow-x-auto p-2">
        <table>
          <thead>
            <tr><th>Time</th><th>Selection</th><th>Odds</th><th>Model</th><th>EV</th><th>Label</th><th>Outcome</th></tr>
          </thead>
          <tbody>
            {data.predictions.map((p) => (
              <tr key={p.id}>
                <td>{new Date(p.created_at).toLocaleString()}</td>
                <td>{p.selection}<div className="muted text-xs">{p.event_name}</div></td>
                <td>{fmtOdds(p.american)}</td>
                <td>{fmtPct(p.model_prob)}</td>
                <td>{fmtNum(p.ev_pct)}%</td>
                <td><QualBadge value={p.qualification} /></td>
                <td>{p.outcome || "open"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
