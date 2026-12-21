"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson } from "@/lib/client";
import { Empty, FreshBadge, QualBadge, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

type Opp = {
  id: string;
  sport: string;
  league: string;
  eventName: string;
  startTime: string;
  market: string;
  selection: string;
  sportsbook: string | null;
  american: number | null;
  impliedProb: number | null;
  noVigProb: number | null;
  modelProb: number | null;
  edge: number | null;
  evPct: number | null;
  disagreement: number | null;
  qualification: string;
  reasons: string[];
  risks: string[];
  invalidateIf: string[];
  freshness: string;
  verifiedAt: string | null;
  dataQuality: number;
};

export default function PicksPage() {
  const [rows, setRows] = useState<Opp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sport, setSport] = useState("all");
  const [market, setMarket] = useState("all");
  const [qual, setQual] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ ranked: Opp[] }>("/api/slate")
      .then((d) => setRows(d.ranked))
      .catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    return (rows || []).filter((r) => {
      if (sport !== "all" && r.sport !== sport) return false;
      if (market !== "all" && r.market !== market) return false;
      if (qual !== "all" && r.qualification !== qual) return false;
      if (q && !`${r.selection} ${r.eventName}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [rows, sport, market, qual, q]);

  if (error) return <Empty title="Picks terminal unavailable" detail={error} />;
  if (!rows) return <div className="muted">Loading model board…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-semibold">AI Picks Terminal</h1>
        <p className="muted mt-1 text-sm">Model estimates are labeled separately from verified prices. Unqualified rows stay visible as NO BET.</p>
      </div>
      <div className="panel grid gap-3 p-4 md:grid-cols-5">
        <input placeholder="Search team or selection" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={sport} onChange={(e) => setSport(e.target.value)}>
          <option value="all">All sports</option>
          {["nfl", "nba", "mlb", "nhl", "soccer", "ncaaf", "ncaab", "wnba", "ufc", "tennis"].map((s) => (
            <option key={s} value={s}>{s.toUpperCase()}</option>
          ))}
        </select>
        <select value={market} onChange={(e) => setMarket(e.target.value)}>
          <option value="all">All markets</option>
          <option value="moneyline">Moneyline</option>
          <option value="spread">Spread</option>
          <option value="total">Total</option>
        </select>
        <select value={qual} onChange={(e) => setQual(e.target.value)}>
          <option value="all">All labels</option>
          <option value="premium">Premium</option>
          <option value="strong">Strong</option>
          <option value="moderate">Moderate</option>
          <option value="watchlist">Watchlist</option>
          <option value="no_bet">No bet</option>
        </select>
        <div className="muted self-center text-sm">{filtered.length} rows</div>
      </div>
      <div className="space-y-3">
        {filtered.slice(0, 80).map((row) => (
          <div key={row.id} className="panel p-4">
            <button className="w-full text-left" onClick={() => setOpen(open === row.id ? null : row.id)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{row.selection}</div>
                  <div className="muted text-xs">{row.eventName} · {row.league} · {new Date(row.startTime).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-2">
                  <FreshBadge value={row.freshness} />
                  <QualBadge value={row.qualification} />
                </div>
              </div>
              <div className="muted mt-2 text-xs">{open === row.id ? "Hide analysis" : "Show analysis"}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-6">
                <div><div className="muted text-xs">Price</div>{fmtOdds(row.american)} {row.sportsbook || ""}</div>
                <div><div className="muted text-xs">Implied</div>{fmtPct(row.impliedProb)}</div>
                <div><div className="muted text-xs">No-vig</div>{fmtPct(row.noVigProb)}</div>
                <div><div className="muted text-xs">Model</div>{fmtPct(row.modelProb)}</div>
                <div><div className="muted text-xs">Edge</div>{fmtPct(row.edge)}</div>
                <div><div className="muted text-xs">EV</div>{fmtNum(row.evPct)}%</div>
              </div>
            </button>
            {open === row.id && (
              <div className="mt-3 space-y-2 border-t border-[#243041] pt-3 text-sm">
                <p><span className="muted">Verified:</span> {row.verifiedAt || "No verified price"} · quality {fmtPct(row.dataQuality)}</p>
                <p><span className="muted">Disagreement:</span> {fmtNum(row.disagreement, 3)}</p>
                {row.reasons.map((r) => <p key={r}>{r}</p>)}
                {row.risks.map((r) => <p key={r} className="yellow">{r}</p>)}
                <p className="muted">Invalidate if: {row.invalidateIf.join(" ")}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
