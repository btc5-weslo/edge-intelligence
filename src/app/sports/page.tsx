"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson } from "@/lib/client";
import { Empty, fmtOdds } from "@/components/ui";

const FRAMEWORK: Record<string, { title: string; model: string; caution: string; stats: string[] }> = {
  nfl: { title: "NFL", model: "Elo, logistic, Bayesian, Monte Carlo, weather and injury adjustments.", caution: "Advanced licensed metrics are omitted unless a verified feed exists.", stats: ["Record", "Home/road", "Injuries", "Weather"] },
  nba: { title: "NBA", model: "Win-rate Elo with home court and scoring-environment totals.", caution: "Props stay unmodeled without minutes data.", stats: ["Record", "Injuries", "Indoor venue"] },
  mlb: { title: "MLB", model: "Official MLB schedule plus Poisson run environment.", caution: "Empty offseason slates are shown honestly.", stats: ["Standings", "Probable pitchers when posted"] },
  nhl: { title: "NHL", model: "Official NHL scores cross-checked with ESPN, Poisson goals.", caution: "Goalie confirmation required for full confidence.", stats: ["Scores", "Standings"] },
  soccer: { title: "Soccer", model: "Poisson score distributions with explicit draw probability.", caution: "Basketball methods are not applied.", stats: ["League slate", "Home advantage"] },
  ufc: { title: "UFC / MMA", model: "Restricted until verified rate stats exist.", caution: "Win streaks are not sufficient evidence.", stats: ["Card listing"] },
  tennis: { title: "Tennis", model: "Restricted until serve/return samples exist.", caution: "Head-to-head is context only.", stats: ["Tournament listing"] },
  ncaaf: { title: "NCAAF", model: "Elo/logistic with wider uncertainty than NFL.", caution: "Missing advanced stats reduce quality.", stats: ["Record", "Venue"] },
  ncaab: { title: "NCAAB", model: "Elo/logistic with college sample caution.", caution: "Injury reporting is incomplete.", stats: ["Record"] },
  wnba: { title: "WNBA", model: "NBA-family model with WNBA sample caution.", caution: "Offseason dates return empty.", stats: ["Record", "Injuries"] },
};

export default function SportsPage() {
  const [sport, setSport] = useState("nba");
  const [data, setData] = useState<{ events: Array<{ id: string; sport: string; name: string; league: string; statusDetail: string; home: { record: string | null }; away: { record: string | null }; markets: Array<{ market: string; selection: string; american: number | null }> }>; injuries: Array<{ sport: string; athlete: string; team: string; status: string }> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<typeof data>("/api/slate").then(setData).catch((e) => setError(e.message));
  }, []);

  const events = useMemo(() => (data?.events || []).filter((e) => e.sport === sport), [data, sport]);
  const injuries = useMemo(() => (data?.injuries || []).filter((e) => e.sport === sport), [data, sport]);
  const fw = FRAMEWORK[sport];

  if (error) return <Empty title="Sport module unavailable" detail={error} />;
  if (!data) return <div className="muted">Loading sport intelligence…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Sport intelligence</h1>
      <div className="flex flex-wrap gap-2">
        {Object.keys(FRAMEWORK).map((id) => (
          <button key={id} className={sport === id ? "primary" : "ghost"} onClick={() => setSport(id)}>{id.toUpperCase()}</button>
        ))}
      </div>
      <div className="panel p-4">
        <h2 className="text-xl font-semibold">{fw.title}</h2>
        <p className="mt-2 text-sm">{fw.model}</p>
        <p className="yellow mt-2 text-sm">{fw.caution}</p>
        <p className="muted mt-2 text-sm">Tracked inputs: {fw.stats.join(" · ")}</p>
      </div>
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
