import { NextRequest, NextResponse } from "next/server";
import { americanToDecimal, americanToFractional, decimalToAmerican, expectedValue, impliedProbability, noVigTwoWay, payout } from "@/lib/odds";
import { analyzeParlay, generateEliteParlays, optimizeParlays, ParlayFilters, ParlayLeg } from "@/lib/parlay";
import { fractionalKelly, riskOfRuin, varianceSimulation } from "@/lib/bankroll";
import { twoWayArb } from "@/lib/arb";
import { buildIntelligence } from "@/lib/intelligence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as Record<string, unknown>;
  const action = String(body.action || "");
  try {
    if (action === "convert") {
      const american = Number(body.american);
      const stake = Number(body.stake || 100);
      return NextResponse.json({
        american,
        decimal: americanToDecimal(american),
        fractional: americanToFractional(american),
        implied: impliedProbability(american),
        payout: payout(stake, american),
      });
    }
    if (action === "novig") {
      return NextResponse.json(noVigTwoWay(Number(body.a), Number(body.b)));
    }
    if (action === "ev") {
      return NextResponse.json(expectedValue(Number(body.probability), Number(body.american), Number(body.stake || 1)));
    }
    if (action === "kelly") {
      return NextResponse.json(fractionalKelly(Number(body.probability), Number(body.american), Number(body.fraction || 0.25)));
    }
    if (action === "parlay") {
      return NextResponse.json(analyzeParlay((body.legs as ParlayLeg[]) || [], Number(body.stake || 1)));
    }
    if (action === "optimize") {
      const intel = await buildIntelligence();
      const candidates: ParlayLeg[] = intel.ranked
        .filter((o) => o.american != null && o.modelProb != null && o.qualification !== "no_bet")
        .slice(0, 20)
        .map((o) => ({
          id: o.id,
          eventId: o.eventId,
          label: `${o.selection} (${o.eventName})`,
          american: o.american,
          probability: o.modelProb,
          verified: o.verifiedAt != null,
          stale: o.freshness === "stale",
          marketOpen: true,
          sport: o.sport,
          market: o.market,
          sportsbook: o.sportsbook,
          gradeScore: o.gradeScore,
          grade: o.grade,
        }));
      return NextResponse.json(
        optimizeParlays(candidates, {
          legs: Number(body.legs || 2),
          minProb: body.minProb != null ? Number(body.minProb) : undefined,
          objective: (body.objective as "probability" | "ev" | "balanced") || "balanced",
        }),
      );
    }
    if (action === "elite") {
      const intel = await buildIntelligence();
      const filters = (body.filters as ParlayFilters) || {};
      const candidates: ParlayLeg[] = intel.ranked
        .filter((o) => o.american != null && o.modelProb != null && ["premium", "strong", "moderate"].includes(o.qualification))
        .map((o) => ({
          id: o.id,
          eventId: o.eventId,
          label: `${o.selection} (${o.eventName})`,
          american: o.american,
          probability: o.modelProb,
          verified: o.verifiedAt != null,
          stale: o.freshness === "stale",
          marketOpen: true,
          sport: o.sport,
          market: o.market,
          sportsbook: o.sportsbook,
          gradeScore: o.gradeScore,
          grade: o.grade,
        }));
      return NextResponse.json(generateEliteParlays(candidates, filters));
    }
    if (action === "arb") {
      return NextResponse.json(twoWayArb(Number(body.a), Number(body.b), Number(body.stake || 100)));
    }
    if (action === "simulate") {
      return NextResponse.json({
        ruin: riskOfRuin({
          bankrollUnits: Number(body.bankrollUnits || 50),
          unit: Number(body.unit || 1),
          pWin: Number(body.pWin || 0.52),
          americanOdds: Number(body.american || -110),
          bets: Number(body.bets || 200),
          trials: 800,
        }),
        path: varianceSimulation({
          start: Number(body.bankrollUnits || 50),
          stake: Number(body.unit || 1),
          pWin: Number(body.pWin || 0.52),
          americanOdds: Number(body.american || -110),
          bets: Number(body.bets || 80),
        }),
      });
    }
    if (action === "decimalToAmerican") {
      return NextResponse.json({ american: decimalToAmerican(Number(body.decimal)) });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Tool failed" }, { status: 400 });
  }
}
