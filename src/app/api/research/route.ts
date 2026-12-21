import { NextRequest, NextResponse } from "next/server";
import { answerResearch } from "@/lib/research";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { question?: string };
  const result = await answerResearch(body.question || "");
  return NextResponse.json(result);
}
