import { NextRequest, NextResponse } from "next/server";
import { buildIntelligence } from "@/lib/intelligence";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get("date") || undefined;
  try {
    const data = await buildIntelligence(date);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Slate failed" }, { status: 500 });
  }
}
