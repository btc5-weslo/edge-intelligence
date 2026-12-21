import { NextRequest, NextResponse } from "next/server";
import { getSetting, setSetting } from "@/lib/db";
import { oddsApiKey } from "@/lib/providers";

export const runtime = "nodejs";

function mask(value: string | null) {
  if (!value) return null;
  if (value.length < 8) return "••••";
  return `${value.slice(0, 3)}••••${value.slice(-2)}`;
}

export async function GET() {
  return NextResponse.json({
    oddsApiConfigured: Boolean(oddsApiKey()),
    oddsApiMasked: mask(oddsApiKey()),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY || getSetting("OPENAI_API_KEY")),
    notes: [
      "ODDS_API_KEY enables multi-book line shopping from The Odds API.",
      "OPENAI_API_KEY is optional. The research assistant works without it using live data and labeled evidence.",
      "Keys are stored server-side and never returned in full.",
    ],
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { oddsApiKey?: string; openaiApiKey?: string };
  if (body.oddsApiKey != null) setSetting("ODDS_API_KEY", body.oddsApiKey.trim());
  if (body.openaiApiKey != null) setSetting("OPENAI_API_KEY", body.openaiApiKey.trim());
  return NextResponse.json({ ok: true, oddsApiConfigured: Boolean(oddsApiKey()) });
}
