"use client";

import { useState } from "react";
import { postJson } from "@/lib/client";
import { fmtNum, fmtPct } from "@/components/ui";

export default function ToolsPage() {
  const [american, setAmerican] = useState("-110");
  const [stake, setStake] = useState("100");
  const [prob, setProb] = useState("0.55");
  const [other, setOther] = useState("-110");
  const [convert, setConvert] = useState<Record<string, unknown> | null>(null);
  const [ev, setEv] = useState<Record<string, unknown> | null>(null);
  const [novig, setNovig] = useState<Record<string, unknown> | null>(null);
  const [kelly, setKelly] = useState<Record<string, unknown> | null>(null);
  const [slip, setSlip] = useState(" -110\n+150 ");
  const [slipOut, setSlipOut] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  async function runConvert() {
    setError(null);
    try {
      setConvert(await postJson("/api/tools", { action: "convert", american: Number(american), stake: Number(stake) }));
      setEv(await postJson("/api/tools", { action: "ev", probability: Number(prob), american: Number(american), stake: Number(stake) }));
      setNovig(await postJson("/api/tools", { action: "novig", a: Number(american), b: Number(other) }));
      setKelly(await postJson("/api/tools", { action: "kelly", probability: Number(prob), american: Number(american) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Calculator failed");
    }
  }

  async function analyzeSlip() {
    const prices = slip.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n !== 0);
    if (prices.length < 1) return;
    const legs = prices.map((americanOdds, i) => ({
      id: `s${i}`,
      eventId: `manual-${i}`,
      label: `Leg ${i + 1}`,
      american: americanOdds,
      probability: null,
      verified: true,
      stale: false,
      marketOpen: true,
    }));
    const result = await postJson<{ combinedAmerican: number | null; payout: number | null; reasons: string[] }>("/api/tools", {
      action: "parlay",
      legs: prices.length === 1 ? [...legs, { ...legs[0], id: "s-dup-check", eventId: "manual-x" }] : legs,
      stake: Number(stake),
    });
    setSlipOut(
      prices.length === 1
        ? `Single price converted via parlay engine is not applicable. Use the odds converter.`
        : `Combined ${result.combinedAmerican == null ? "—" : Math.round(result.combinedAmerican)} · payout ${fmtNum(result.payout, 2)}. ${result.reasons.join(" ")} Joint probability needs model inputs from the Parlay Lab.`,
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Odds tools and bet slip</h1>
      <div className="panel grid gap-3 p-4 md:grid-cols-5">
        <input value={american} onChange={(e) => setAmerican(e.target.value)} placeholder="American odds" />
        <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Opposite price" />
        <input value={prob} onChange={(e) => setProb(e.target.value)} placeholder="Model probability" />
        <input value={stake} onChange={(e) => setStake(e.target.value)} placeholder="Stake" />
        <button className="primary" onClick={runConvert}>Calculate</button>
      </div>
      {error && <p className="red text-sm">{error}</p>}
      {convert && (
        <div className="grid gap-3 md:grid-cols-4">
          <div className="panel p-4"><div className="muted text-xs">Decimal</div>{fmtNum(convert.decimal as number, 3)}</div>
          <div className="panel p-4"><div className="muted text-xs">Implied</div>{fmtPct(convert.implied as number)}</div>
          <div className="panel p-4"><div className="muted text-xs">Profit</div>{fmtNum((convert.payout as { profit: number }).profit, 2)}</div>
          <div className="panel p-4"><div className="muted text-xs">No-vig this side</div>{fmtPct(novig?.a as number)}</div>
        </div>
      )}
      {ev && <div className="panel p-4 text-sm">EV {fmtNum(ev.evPct as number, 2)}% of stake. Kelly recommended fraction {fmtPct(kelly?.recommended as number)}. {(kelly?.warning as string) || ""}</div>}
      <div className="panel p-4">
        <h2 className="font-semibold">Bet slip analyzer</h2>
        <p className="muted mt-1 text-sm">Enter American prices, one per line. Combined odds are calculated from verified user-entered prices only.</p>
        <textarea className="mt-3 w-full" rows={4} value={slip} onChange={(e) => setSlip(e.target.value)} />
        <button className="primary mt-3" onClick={analyzeSlip}>Analyze slip</button>
        {slipOut && <p className="mt-3 text-sm">{slipOut}</p>}
      </div>
    </div>
  );
}
