import { NextResponse } from "next/server";
import { buildSeasonPredictions } from "@/lib/season";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json(await buildSeasonPredictions());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Season predictions failed" }, { status: 500 });
  }
}
