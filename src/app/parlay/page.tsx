"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";
import { CartLeg, readCart, writeCart } from "@/lib/parlayCart";
import { GRADE_DISCLOSURE } from "@/lib/grading";
import { SPORT_IDS } from "@/lib/sports";
import { Empty, GradeBadge, fmtNum, fmtOdds, fmtPct } from "@/components/ui";

type Opp = {
  id: string;
  eventId: string;
  sport: string;
  market: string;
  selection: string;
  eventName: string;
  american: number | null;
  modelProb: number | null;
  verifiedAt: string | null;
  freshness: string;
  qualification: string;
  grade: string;
  gradeScore: number;
  sportsbook: string | null;
};

type EliteRow = {
  name: string;
  refused?: boolean;
  reason?: string;
  legs?: CartLeg[];
  analysis?: {
    combinedDecimal: number | null;
    combinedAmerican: number | null;
    jointProbability: number | null;
    independentJoint: number | null;
    payout: number | null;
    profit: number | null;
    grade: string;
    gradeScore: number;
    biggestRisk: string;
    correlation: { message: string };
    rejected: boolean;
    reasons: string[];
  };
};

export default function ParlayPage() {
  const [board, setBoard] = useState<Opp[]>([]);
  const [legs, setLegs] = useState<CartLeg[]>([]);
  const [analysis, setAnalysis] = useState<EliteRow["analysis"] | null>(null);
  const [elite, setElite] = useState<{ availableQualifiedLegs: number; conservative: EliteRow; balanced: EliteRow; higherPayout: EliteRow } | null>(null);
  const [legCount, setLegCount] = useState(3);
  const [sport, setSport] = useState("all");
  const [minGrade, setMinGrade] = useState(0);
  const [minOdds, setMinOdds] = useState("");
  const [maxOdds, setMaxOdds] = useState("");
  const [risk, setRisk] = useState("balanced");
  const [marketType, setMarketType] = useState("both");
  const [mode, setMode] = useState("multi");
  const [book, setBook] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLegs(readCart());
    getJson<{ ranked: Opp[] }>("/api/slate")
      .then((d) => setBoard(d.ranked.filter((r) => r.american != null)))
      .catch((e) => setError(e.message));
  }, []);

  async function recalc(next: CartLeg[]) {
    setLegs(next);
    writeCart(next);
    if (next.length >= 2) setAnalysis(await postJson("/api/tools", { action: "parlay", legs: next, stake: 10 }));
    else setAnalysis(null);
  }

  function add(row: Opp) {
    if (legs.some((l) => l.id === row.id) || legs.length >= 15) return;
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
        sport: row.sport,
        market: row.market,
        sportsbook: row.sportsbook,
        gradeScore: row.gradeScore,
        grade: row.grade,
      },
    ]);
  }

  async function generate() {
    setError(null);
    try {
      setElite(await postJson("/api/tools", {
        action: "elite",
        filters: {
          legs: legCount,
          sports: sport === "all" ? undefined : [sport],
          minGrade: minGrade || undefined,
          minAmerican: minOdds ? Number(minOdds) : undefined,
          maxAmerican: maxOdds ? Number(maxOdds) : undefined,
          risk,
          marketType,
          mode,
          sportsbook: book || undefined,
        },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Parlay generation failed");
    }
  }

  if (error && !board.length) return <Empty title="Parlay Builder unavailable" detail={error} />;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Custom Leg Parlay Generator</h1>
      <p className="muted text-sm">Supports 2–15 legs. Same-game tickets disclose correlation and haircut joint probability. Weak legs are never used as filler. {GRADE_DISCLOSURE}</p>
      <div className="panel grid gap-3 p-4 md:grid-cols-4">
        <label className="text-sm">Legs <input className="mt-1 w-full" type="number" min={2} max={15} value={legCount} onChange={(e) => setLegCount(Number(e.target.value))} /></label>
        <label className="text-sm">Sport
          <select className="mt-1 w-full" value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="all">All sports</option>
            {SPORT_IDS.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
          </select>
        </label>
        <label className="text-sm">Min grade score <input className="mt-1 w-full" type="number" min={0} max={100} value={minGrade} onChange={(e) => setMinGrade(Number(e.target.value))} /></label>
        <label className="text-sm">Risk
          <select className="mt-1 w-full" value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option value="conservative">Conservative</option>
            <option value="balanced">Balanced</option>
            <option value="aggressive">Aggressive</option>
          </select>
        </label>
        <label className="text-sm">Min odds <input className="mt-1 w-full" value={minOdds} onChange={(e) => setMinOdds(e.target.value)} placeholder="-200" /></label>
        <label className="text-sm">Max odds <input className="mt-1 w-full" value={maxOdds} onChange={(e) => setMaxOdds(e.target.value)} placeholder="+250" /></label>
        <label className="text-sm">Market type
          <select className="mt-1 w-full" value={marketType} onChange={(e) => setMarketType(e.target.value)}>
            <option value="both">Both</option>
            <option value="game">Game lines</option>
            <option value="props">Player props</option>
          </select>
        </label>
        <label className="text-sm">Construction
          <select className="mt-1 w-full" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="multi">Multi-game</option>
            <option value="same">Same-game</option>
            <option value="either">Either</option>
          </select>
        </label>
        <label className="text-sm md:col-span-2">Sportsbook <input className="mt-1 w-full" value={book} onChange={(e) => setBook(e.target.value)} placeholder="Optional exact book name" /></label>
        <button className="primary self-end" onClick={generate}>Generate Parlay A / B / C</button>
      </div>
      {error && <p className="yellow text-sm">{error}</p>}
      {elite && (
        <div className="grid gap-3 lg:grid-cols-3">
          {[elite.conservative, elite.balanced, elite.higherPayout].map((row) => (
            <div key={row.name} className="panel p-4 text-sm">
              <h2 className="font-semibold">{row.name}</h2>
              {"refused" in row && row.refused ? (
                <p className="yellow mt-2">{row.reason}</p>
              ) : (
                <div className="mt-2 space-y-1">
                  <div>{row.legs?.length} legs · {fmtOdds(row.analysis?.combinedAmerican)} · decimal {fmtNum(row.analysis?.combinedDecimal, 2)}</div>
                  <div>Hit probability {fmtPct(row.analysis?.jointProbability)} <GradeBadge grade={row.analysis?.grade} score={row.analysis?.gradeScore} /></div>
                  <div>Payout {fmtNum(row.analysis?.payout, 2)} · profit {fmtNum(row.analysis?.profit, 2)} on 10</div>
                  <p className="muted">{row.analysis?.correlation.message}</p>
                  <p className="yellow">{row.analysis?.biggestRisk}</p>
                  {(row.legs || []).map((leg) => <div key={leg.id} className="muted text-xs">{leg.label} · {fmtOdds(leg.american)} · {fmtPct(leg.probability)}</div>)}
                </div>
              )}
            </div>
          ))}
          <p className="muted text-xs lg:col-span-3">Qualified legs available: {elite.availableQualifiedLegs}. Auto parlays use qualified selections only.</p>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Add evaluated selections</h2>
          <div className="max-h-[520px] space-y-2 overflow-auto">
            {board.length === 0 && <p className="muted text-sm">No verified prices are available to add.</p>}
            {board.slice(0, 50).map((row) => (
              <button key={row.id} className="ghost w-full text-left" onClick={() => add(row)}>
                {row.selection} · {fmtOdds(row.american)} · {row.grade} · {row.qualification.replace("_", " ")}
                <div className="muted text-xs">{row.eventName}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 font-semibold">Custom ticket</h2>
          {legs.length === 0 && <p className="muted text-sm">Add legs from this board, Elite Picks, or Today&apos;s Games.</p>}
          {legs.map((leg) => (
            <div key={leg.id} className="mb-2 flex items-center justify-between gap-2 text-sm">
              <span>{leg.label}</span>
              <button className="ghost" onClick={() => recalc(legs.filter((l) => l.id !== leg.id))}>Remove</button>
            </div>
          ))}
          {analysis && (
            <div className="mt-3 space-y-1 text-sm">
              <div>Combined odds: {fmtOdds(analysis.combinedAmerican)} · decimal {fmtNum(analysis.combinedDecimal, 2)}</div>
              <div>Estimated hit probability: {analysis.jointProbability == null ? "Insufficiently modeled" : fmtPct(analysis.jointProbability)}</div>
              {analysis.independentJoint != null && analysis.jointProbability != null && analysis.independentJoint !== analysis.jointProbability && (
                <div className="muted">Independent product would have been {fmtPct(analysis.independentJoint)}; correlation haircut applied.</div>
              )}
              <div>Grade {analysis.grade} ({analysis.gradeScore}) · payout {fmtNum(analysis.payout, 2)} · profit {fmtNum(analysis.profit, 2)}</div>
              <p className="muted">{analysis.correlation.message}</p>
              <p className="yellow">{analysis.biggestRisk}</p>
              {analysis.rejected && <p className="yellow">{analysis.reasons.join(" ")}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
