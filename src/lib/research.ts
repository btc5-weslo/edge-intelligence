import { buildIntelligence } from "./intelligence";
import { PLAYBOOK } from "./playbook";
import { EvidenceKind } from "./types";

export async function answerResearch(question: string) {
  const q = question.trim();
  const intel = await buildIntelligence();
  const lower = q.toLowerCase();
  const evidence: { kind: EvidenceKind; text: string }[] = [];

  if (!q) {
    return { answer: "Ask a question about today's slate, a market, or a tool.", evidence, unavailable: false };
  }

  if (/explain|what is|odds|kelly|ev|vig|clv/.test(lower) && /odds|kelly|expected|vig|clv|spread|parlay/.test(lower)) {
    const article = PLAYBOOK.find((a) => lower.includes(a.title.toLowerCase().split(" ")[0])) || PLAYBOOK[0];
    evidence.push({ kind: "verified", text: "Answered from the in-app playbook, not from a live model." });
    return { answer: `${article.title}. ${article.body.join(" ")}`, evidence, unavailable: false };
  }

  const sportHit = ["nfl", "nba", "mlb", "nhl", "soccer", "ufc", "tennis", "ncaaf", "ncaab", "wnba", "boxing", "golf", "nascar", "f1"].find((s) => lower.includes(s));
  const events = sportHit ? intel.events.filter((e) => e.sport === sportHit) : intel.events;
  evidence.push({
    kind: "verified",
    text: `Retrieved ${intel.events.length} live events from public providers at ${intel.briefing.generatedAt}.`,
  });

  if (/injur/.test(lower)) {
    const rows = (sportHit ? intel.injuries.filter((i) => i.sport === sportHit) : intel.injuries).slice(0, 8);
    if (!rows.length) {
      evidence.push({ kind: "unavailable", text: "No injury rows were returned for this query." });
      return { answer: "No verified injury listings are available for that filter right now.", evidence, unavailable: true };
    }
    evidence.push({ kind: "verified", text: "Injury text is taken from ESPN public injury feeds." });
    return {
      answer: rows.map((r) => `${r.athlete} (${r.team}): ${r.status}${r.detail ? ` — ${r.detail}` : ""}`).join("\n"),
      evidence,
      unavailable: false,
    };
  }

  if (/best price|line shop|odds/.test(lower)) {
    const priced = events.filter((e) => e.markets.length);
    if (!priced.length) {
      evidence.push({ kind: "unavailable", text: "No verified sportsbook prices are attached to the current slate." });
      return { answer: "No verified prices are available to compare.", evidence, unavailable: true };
    }
    const lines = priced.slice(0, 6).map((e) => {
      const ml = e.markets.filter((m) => m.market === "moneyline");
      return `${e.name}: ${ml.map((m) => `${m.selection} ${m.american} (${m.sportsbook})`).join(", ") || "no moneyline"}`;
    });
    evidence.push({ kind: "verified", text: "Prices shown are the best currently stored public quotes, labeled by sportsbook." });
    return { answer: lines.join("\n"), evidence, unavailable: false };
  }

  if (/strongest|opportunit|pick|ev|edge|slate|mismatch/.test(lower)) {
    const ranked = intel.ranked.filter((o) => (!sportHit || o.sport === sportHit) && o.qualification !== "no_bet").slice(0, 5);
    const scope = sportHit ? sportHit.toUpperCase() : "the verified slate";
    evidence.push({ kind: "model", text: "Rankings use independent model probability, no-vig price, EV, data quality, and disagreement." });
    if (!ranked.length) {
      return {
        answer: `NO BET. No ${scope} selection currently clears qualification rules.`,
        evidence,
        unavailable: false,
      };
    }
    return {
      answer: ranked
        .map(
          (o) =>
            `${o.selection} · ${o.eventName} · ${o.market} · ${o.american} · model ${(o.modelProb! * 100).toFixed(1)}% · EV ${o.evPct?.toFixed(1)}% · ${o.qualification}`,
        )
        .join("\n"),
      evidence,
      unavailable: false,
    };
  }

  if (/against|risk|invalidat/.test(lower)) {
    const top = intel.ranked[0];
    if (!top) {
      evidence.push({ kind: "unavailable", text: "No analyzed selections are available." });
      return { answer: "There is no current selection to critique.", evidence, unavailable: true };
    }
    evidence.push({ kind: "model", text: "Risks are generated from model disagreement, injuries, and data limits." });
    return { answer: `${top.selection}: ${top.risks.join(" ")} Invalidate if: ${top.invalidateIf.join(" ")}`, evidence, unavailable: false };
  }

  evidence.push({ kind: "statistical", text: intel.briefing.headline });
  return {
    answer: `${intel.briefing.headline}\n${intel.briefing.researchNotes.join(" ")}\nAsk about injuries, strongest opportunities, best price, or a playbook concept.`,
    evidence,
    unavailable: false,
  };
}
