"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";

export default function AlertsPage() {
  const [kind, setKind] = useState("odds");
  const [query, setQuery] = useState("Chiefs");
  const [sport, setSport] = useState("nfl");
  const [data, setData] = useState<{ alerts: Array<{ id: string; kind: string; query: string }>; events: Array<{ message: string; created_at: string }> } | null>(null);
  const [fired, setFired] = useState<string[]>([]);

  async function reload() {
    setData(await getJson("/api/alerts"));
  }
  useEffect(() => {
    reload().catch(() => undefined);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Alerts</h1>
      <div className="panel grid gap-3 p-4 md:grid-cols-4">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="odds">Odds / line movement</option>
          <option value="injury">Injuries</option>
        </select>
        <select value={sport} onChange={(e) => setSport(e.target.value)}>
          {["nfl", "nba", "mlb", "nhl", "ncaaf", "ncaab"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="primary" onClick={async () => { await postJson("/api/alerts", { action: "create", kind, sport, query }); await reload(); }}>Create alert</button>
      </div>
      <button className="ghost" onClick={async () => { const res = await postJson<{ fired: string[] }>("/api/alerts", { action: "scan" }); setFired(res.fired); await reload(); }}>Scan live conditions</button>
      {fired.length > 0 && <div className="panel p-4 text-sm">{fired.map((f) => <div key={f}>{f}</div>)}</div>}
      <div className="panel p-4">
        <h2 className="font-semibold">Active alerts</h2>
        {(data?.alerts || []).map((a) => <div key={a.id} className="mt-2 text-sm">{a.kind} · {a.query}</div>)}
        <h2 className="mt-4 font-semibold">Fired events</h2>
        {(data?.events || []).map((e, i) => <div key={i} className="muted mt-1 text-sm">{e.created_at}: {e.message}</div>)}
      </div>
    </div>
  );
}
