import { Opportunity } from "./types";

export const PICK_CATEGORIES = [
  ["overall", "Best Overall"],
  ["props", "Best Player Props"],
  ["moneyline", "Best Moneylines"],
  ["spread", "Best Spreads"],
  ["total", "Best Totals"],
  ["under", "Best Unders"],
  ["over", "Best Overs"],
  ["value", "Best Value Bets"],
  ["safer", "Best Lower-Risk"],
  ["longshot", "Best Long-Shots"],
] as const;

export type PickCategory = (typeof PICK_CATEGORIES)[number][0];

function rankScore(o: Opportunity): number {
  if (o.qualification === "no_bet") return -100 + (o.gradeScore ?? 0) / 10;
  return (
    (o.modelProb ?? 0) * 25 +
    Math.max(0, o.evPct ?? 0) * 1.5 +
    o.dataQuality * 20 +
    (1 - (o.disagreement ?? 0.2)) * 15 +
    (o.american != null ? 8 : 0) +
    o.gradeScore
  );
}

function ranked(rows: Opportunity[]): Opportunity[] {
  return [...rows].sort((a, b) => rankScore(b) - rankScore(a));
}

export function categorizePicks(rows: Opportunity[]): Record<PickCategory, Opportunity[]> {
  const priced = rows.filter((r) => r.american != null && r.qualification !== "no_bet");
  return {
    overall: ranked(priced).slice(0, 12),
    props: ranked(priced.filter((r) => r.market.includes("prop"))).slice(0, 12),
    moneyline: ranked(priced.filter((r) => r.market === "moneyline")).slice(0, 12),
    spread: ranked(priced.filter((r) => r.market === "spread")).slice(0, 12),
    total: ranked(priced.filter((r) => r.market === "total")).slice(0, 12),
    under: ranked(priced.filter((r) => r.market === "total" && /^under/i.test(r.selection))).slice(0, 12),
    over: ranked(priced.filter((r) => r.market === "total" && /^over/i.test(r.selection))).slice(0, 12),
    value: ranked(priced.filter((r) => (r.evPct ?? 0) > 0)).slice(0, 12),
    safer: ranked(priced.filter((r) => (r.modelProb ?? 0) >= 0.58 && (r.american ?? 0) <= 120)).slice(0, 12),
    longshot: ranked(priced.filter((r) => (r.american ?? 0) >= 150)).slice(0, 12),
  };
}
