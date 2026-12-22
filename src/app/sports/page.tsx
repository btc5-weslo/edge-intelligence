"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson } from "@/lib/client";
import { LEAGUES, SPORT_FRAMEWORK } from "@/lib/sports";
import { Empty, fmtOdds } from "@/components/ui";

export default function SportsPage() {
  const [sport, setSport] = useState("nba");
  const [data, setData] = useState<{ events: Array<{ id: string; sport: string; name: string; league: string; statusDetail: string; home: { record: string | null }; away: { record: string | null }; markets: Array<{ market: string; selection: string; american: number | null }> }>; injuries: Array<{ sport: string; athlete: string; team: string; status: string }>; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<typeof data>("/api/slate").then(setData).catch((e) => setError(e.message));
  }, []);

  const events = useMemo(() => (data?.events || []).filter((e) => e.sport === sport), [data, sport]);
  const injuries = useMemo(() => (data?.injuries || []).filter((e) => e.sport === sport), [data, sport]);
  const fw = SPORT_FRAMEWORK[sport as keyof typeof SPORT_FRAMEWORK];
  const sportError = (data?.errors || []).find((e) => e.toLowerCase().includes(sport) || e.toLowerCase().includes(fw.title.split(" ")[0].toLowerCase()));

  if (error) return <Empty title="Sport module unavailable" detail={error} />;
  if (!data) return <div className="muted">Loading sport intelligence…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Statistical Analysis</h1>
      <div className="flex flex-wrap gap-2">
        {LEAGUES.map((league) => (
          <button key={league.id} className={sport === league.id ? "primary" : "ghost"} onClick={() => setSport(league.id)}>{league.name}</button>
        ))}
      </div>
      <div className="panel p-4">
        <h2 className="text-xl font-semibold">{fw.title}</h2>
        <p className="mt-2 text-sm">{fw.model}</p>
        <p className="yellow mt-2 text-sm">{fw.caution}</p>
        <p className="muted mt-2 text-sm">Tracked inputs: {fw.stats.join(" · ")}</p>
      </div>
      {sportError && <p className="yellow text-sm">{sportError}</p>}
      {events.length === 0 ? (
        <Empty title={`No verified ${fw.title} events today`} detail="The module stays empty rather than inventing a slate." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {events.map((e) => (
            <div key={e.id} className="panel p-4">
              <div className="font-semibold">{e.name}</div>
              <div className="muted text-xs">{e.league} · {e.statusDetail} · {e.away.record || "—"} / {e.home.record || "—"}</div>
              <div className="mt-2 text-sm">{e.markets.filter((m) => m.market === "moneyline").map((m) => `${m.selection} ${fmtOdds(m.american)}`).join(" · ") || "No verified price"}</div>
            </div>
          ))}
        </div>
      )}
      <div className="panel p-4">
        <h3 className="font-semibold">Injuries</h3>
        {injuries.length === 0 ? <p className="muted mt-2 text-sm">No injury feed rows for this sport.</p> : (
          <ul className="mt-2 space-y-1 text-sm">{injuries.slice(0, 20).map((i, idx) => <li key={idx}>{i.athlete} · {i.team} · {i.status}</li>)}</ul>
        )}
      </div>
    </div>
  );
}
