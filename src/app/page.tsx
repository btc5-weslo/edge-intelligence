"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getJson } from "@/lib/client";
import { Empty, FreshBadge, QualBadge, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

type Slate = {
  events: Array<{
    id: string;
    name: string;
    league: string;
    sport: string;
    status: string;
    statusDetail: string;
    startTime: string;
    home: { name: string; score: number | null; record: string | null };
    away: { name: string; score: number | null; record: string | null };
    markets: Array<{ market: string; selection: string; american: number | null; sportsbook: string }>;
    provenance: { provider: string; freshness: string; retrievedAt: string };
  }>;
  injuries: Array<{ athlete: string; team: string; status: string; sport: string }>;
  ranked: Array<{
    id: string;
    selection: string;
    eventName: string;
    market: string;
    american: number | null;
    evPct: number | null;
    modelProb: number | null;
    qualification: string;
    sport: string;
  }>;
  briefing: {
    headline: string;
    counts: { events: number; live: number; upcoming: number; final: number; injuries: number };
    lineMoves: string[];
    researchNotes: string[];
    importantGames: Array<{ name: string; startTime: string; league: string }>;
  };
  errors: string[];
};

export default function CommandCenter() {
  const [data, setData] = useState<Slate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ providers: Array<{ name: string; ok: boolean; message: string; configured: boolean }> } | null>(null);

  useEffect(() => {
    getJson<Slate>("/api/slate").then(setData).catch((e) => setError(e.message));
    getJson<{ providers: Array<{ name: string; ok: boolean; message: string; configured: boolean }> }>("/api/status")
      .then(setStatus)
      .catch(() => undefined);
  }, []);

  if (error) return <Empty title="Command Center unavailable" detail={error} />;
  if (!data) return <div className="muted">Loading verified slate…</div>;

  const qualified = data.ranked.filter((r) => r.qualification !== "no_bet");

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="text-xs tracking-[0.2em] text-[#3dff9a]">DAILY INTELLIGENCE</div>
        <h1 className="mt-2 text-3xl font-semibold">Command Center</h1>
        <p className="muted mt-2 max-w-3xl">{data.briefing.headline}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Events", data.briefing.counts.events],
            ["Live", data.briefing.counts.live],
            ["Upcoming", data.briefing.counts.upcoming],
            ["Final", data.briefing.counts.final],
            ["Injuries", data.briefing.counts.injuries],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-[#243041] bg-[#0c1117] p-3">
              <div className="muted text-xs">{label}</div>
              <div className="text-2xl font-semibold">{value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid min-w-0 gap-5 lg:grid-cols-3">
        <div className="panel min-w-0 p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Daily edge rankings</h2>
            <Link href="/picks" className="text-sm text-[#3dff9a]">Open picks terminal</Link>
          </div>
          {qualified.length === 0 ? (
            <p className="muted text-sm">NO BET. No selection currently clears qualification rules on verified prices and sample size.</p>
          ) : (
            <div className="max-w-full overflow-x-auto">
              <table className="min-w-[640px]">
                <thead>
                  <tr>
                    <th>Selection</th>
                    <th>Market</th>
                    <th>Price</th>
                    <th>Model</th>
                    <th>EV</th>
                    <th>Label</th>
                  </tr>
                </thead>
                <tbody>
                  {qualified.slice(0, 8).map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div>{row.selection}</div>
                        <div className="muted text-xs">{row.eventName}</div>
                      </td>
                      <td>{row.market}</td>
                      <td>{fmtOdds(row.american)}</td>
                      <td>{fmtPct(row.modelProb)}</td>
                      <td className={(row.evPct || 0) > 0 ? "green" : "red"}>{fmtNum(row.evPct)}%</td>
                      <td><QualBadge value={row.qualification} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="panel p-4">
          <h2 className="text-lg font-semibold">Morning briefing</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.briefing.researchNotes.map((n) => (
              <li key={n} className="muted">{n}</li>
            ))}
          </ul>
          <div className="mt-4 space-y-2">
            {data.briefing.importantGames.slice(0, 5).map((g) => (
              <div key={g.name} className="rounded-lg border border-[#243041] p-2 text-sm">
                <div>{g.name}</div>
                <div className="muted text-xs">{g.league} · {new Date(g.startTime).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-3 text-lg font-semibold">Live and upcoming board</h2>
          {data.events.length === 0 ? (
            <p className="muted text-sm">No verified events for this date. Offseason sports stay empty.</p>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-auto">
              {data.events.slice(0, 20).map((e) => (
                <div key={e.id} className="rounded-xl border border-[#243041] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium">{e.name}</div>
                    <FreshBadge value={e.provenance.freshness} />
                  </div>
                  <div className="muted mt-1 text-xs">
                    {e.league} · {e.statusDetail} · {e.away.record || "—"} vs {e.home.record || "—"} · {e.provenance.provider}
                  </div>
                  <div className="mt-1 text-sm">
                    {e.markets.filter((m) => m.market === "moneyline").slice(0, 2).map((m) => `${m.selection} ${fmtOdds(m.american)}`).join(" · ") || "No verified price"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-5">
          <div className="panel p-4">
            <h2 className="mb-3 text-lg font-semibold">Injury desk</h2>
            {data.injuries.length === 0 ? (
              <p className="muted text-sm">No injury rows returned by public feeds.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.injuries.slice(0, 8).map((i, idx) => (
                  <li key={`${i.athlete}-${idx}`}>{i.athlete} · {i.team} · <span className="yellow">{i.status}</span></li>
                ))}
              </ul>
            )}
          </div>
          <div className="panel p-4">
            <h2 className="mb-3 text-lg font-semibold">Observed line movement</h2>
            {data.briefing.lineMoves.length === 0 ? (
              <p className="muted text-sm">No material open-to-current moves in the current snapshot.</p>
            ) : (
              <ul className="space-y-2 text-sm muted">{data.briefing.lineMoves.map((m) => <li key={m}>{m}</li>)}</ul>
            )}
          </div>
          <div className="panel p-4">
            <h2 className="mb-3 text-lg font-semibold">Provider status</h2>
            <ul className="space-y-1 text-sm">
              {(status?.providers || []).map((p) => (
                <li key={p.name} className={p.ok ? "green" : "yellow"}>{p.name}: {p.ok ? "live" : p.message}</li>
              ))}
            </ul>
            {data.errors.length > 0 && <p className="yellow mt-2 text-xs">{data.errors.join(" · ")}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
