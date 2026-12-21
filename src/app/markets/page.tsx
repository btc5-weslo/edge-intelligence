"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";
import { Empty, fmtOdds } from "@/components/ui";

export default function MarketsPage() {
  const [events, setEvents] = useState<Array<{ id: string; name: string; markets: Array<{ sportsbook: string; market: string; selection: string; american: number | null; openAmerican: number | null }> }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [a, setA] = useState("120");
  const [b, setB] = useState("120");
  const [arb, setArb] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    getJson<{ events: typeof events }>("/api/slate").then((d) => setEvents(d.events)).catch((e) => setError(e.message));
  }, []);

  if (error) return <Empty title="Market desk unavailable" detail={error} />;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Market intelligence</h1>
      <p className="muted text-sm">Line shopping uses currently verified prices. Sharp-action claims are not made without an attributable source.</p>
      <div className="panel p-4">
        <h2 className="mb-3 font-semibold">Line shopping</h2>
        <div className="space-y-3">
          {events.filter((e) => e.markets.length).slice(0, 12).map((event) => {
            const groups = new Map<string, typeof event.markets>();
            for (const m of event.markets) {
              const key = `${m.market}:${m.selection}`;
              groups.set(key, [...(groups.get(key) || []), m]);
            }
            return (
              <div key={event.id} className="rounded-xl border border-[#243041] p-3">
                <div className="font-medium">{event.name}</div>
                {[...groups.entries()].slice(0, 6).map(([key, rows]) => {
                  const best = rows.reduce((x, y) => ((y.american || -9999) > (x.american || -9999) ? y : x));
                  return (
                    <div key={key} className="muted mt-1 text-sm">
                      {key}: best {fmtOdds(best.american)} at {best.sportsbook}
                      {rows.length > 1 ? ` · ${rows.length} books` : " · single verified book"}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div className="panel p-4">
        <h2 className="font-semibold">Arbitrage research</h2>
        <p className="muted mt-1 text-sm">A theoretical arb is shown only when both entered prices are used together. Execution risk remains.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={a} onChange={(e) => setA(e.target.value)} />
          <input value={b} onChange={(e) => setB(e.target.value)} />
          <button className="primary" onClick={async () => setArb(await postJson("/api/tools", { action: "arb", a: Number(a), b: Number(b), stake: 100 }))}>Check prices</button>
        </div>
        {arb && (
          <p className="mt-3 text-sm">
            {arb.exists ? `Theoretical arb. Stakes ${Number(arb.stakeA).toFixed(2)} / ${Number(arb.stakeB).toFixed(2)}. Profit ${Number(arb.profit).toFixed(2)}.` : "No arbitrage: implied probabilities do not sum below 100%."}
            {" "}Odds can move before both sides are filled.
          </p>
        )}
      </div>
    </div>
  );
}
