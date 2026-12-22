"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson } from "@/lib/client";
import { addCartLeg } from "@/lib/parlayCart";
import { categorizePicks, PICK_CATEGORIES, PickCategory } from "@/lib/picksBoard";
import { GRADE_DISCLOSURE } from "@/lib/grading";
import { SPORT_IDS } from "@/lib/sports";
import { Empty, FreshBadge, GradeBadge, QualBadge, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

type Opp = {
  id: string;
  eventId: string;
  sport: string;
  league: string;
  eventName: string;
  startTime: string;
  market: string;
  selection: string;
  sportsbook: string | null;
  american: number | null;
  line: number | null;
  impliedProb: number | null;
  modelProb: number | null;
  evPct: number | null;
  qualification: string;
  reasons: string[];
  risks: string[];
  freshness: string;
  verifiedAt: string | null;
  grade: string;
  gradeScore: number;
  sources: string;
  supportingAnalysis: string;
};

export default function PicksPage() {
  const [rows, setRows] = useState<Opp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sport, setSport] = useState("all");
  const [category, setCategory] = useState<PickCategory>("overall");
  const [q, setQ] = useState("");
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ ranked: Opp[] }>("/api/slate")
      .then((d) => setRows(d.ranked))
      .catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    const base = (rows || []).filter((r) => {
      if (sport !== "all" && r.sport !== sport) return false;
      if (q && !`${r.selection} ${r.eventName}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    return categorizePicks(base as never)[category];
  }, [rows, sport, category, q]);

  if (error) return <Empty title="Elite Picks unavailable" detail={error} />;
  if (!rows) return <div className="muted">Loading Elite Picks Board…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-semibold">The Elite Picks Board</h1>
        <p className="muted mt-1 text-sm">{GRADE_DISCLOSURE} Unqualified rows stay labeled NO BET.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PICK_CATEGORIES.map(([id, label]) => (
          <button key={id} className={category === id ? "primary" : "ghost"} onClick={() => setCategory(id)}>{label}</button>
        ))}
      </div>
      <div className="panel grid gap-3 p-4 md:grid-cols-3">
        <input placeholder="Search team or selection" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={sport} onChange={(e) => setSport(e.target.value)}>
          <option value="all">All sports</option>
          {SPORT_IDS.map((s) => (
            <option key={s} value={s}>{s.toUpperCase()}</option>
          ))}
        </select>
        <div className="muted self-center text-sm">{filtered.length} ranked rows</div>
      </div>
      {filtered.length === 0 ? (
        <Empty title="No verified selections in this category" detail="The board stays empty rather than inventing props, prices, or picks. Spreads, totals, and player props remain unqualified until those markets clear verification." />
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => (
            <div key={row.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{row.selection}</div>
                  <div className="muted text-xs">{row.sport.toUpperCase()} · {row.eventName} · {row.startTime ? new Date(row.startTime).toLocaleString() : "UNVERIFIED"}</div>
                </div>
                <div className="flex items-center gap-2">
                  <FreshBadge value={row.freshness} />
                  <GradeBadge grade={row.grade} score={row.gradeScore} />
                  <QualBadge value={row.qualification} />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                <div><div className="muted text-xs">Market</div>{row.market}</div>
                <div><div className="muted text-xs">Line</div>{row.line ?? "—"}</div>
                <div><div className="muted text-xs">Odds</div>{fmtOdds(row.american)} {row.sportsbook || "UNVERIFIED"}</div>
                <div><div className="muted text-xs">Model probability</div>{fmtPct(row.modelProb)}</div>
                <div><div className="muted text-xs">Implied probability</div>{fmtPct(row.impliedProb)}</div>
                <div><div className="muted text-xs">Expected value</div>{row.evPct == null ? "UNVERIFIED" : `${fmtNum(row.evPct)}%`}</div>
                <div><div className="muted text-xs">Confidence grade</div>{row.grade} ({row.gradeScore})</div>
                <div><div className="muted text-xs">Updated</div>{row.verifiedAt || "UNVERIFIED"}</div>
              </div>
              <p className="mt-3 text-sm"><span className="muted">Supporting analysis:</span> {row.supportingAnalysis}</p>
              <p className="yellow mt-2 text-sm"><span className="muted">Risk factors:</span> {row.risks.join(" ")}</p>
              <p className="muted mt-2 text-xs">Data sources: {row.sources}</p>
              <button
                className="ghost mt-3"
                onClick={() => {
                  addCartLeg({
                    id: row.id,
                    eventId: row.eventId,
                    label: `${row.selection} · ${row.eventName}`,
                    american: row.american,
                    probability: row.modelProb,
                    verified: Boolean(row.verifiedAt),
                    stale: row.freshness === "stale",
                    marketOpen: true,
                    sport: row.sport,
                    market: row.market,
                    sportsbook: row.sportsbook,
                    gradeScore: row.gradeScore,
                    grade: row.grade,
                  });
                  setAdded(row.id);
                }}
              >
                {added === row.id ? "Added to parlay" : "Add to parlay"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
