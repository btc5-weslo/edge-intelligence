import { NextResponse } from "next/server";
import { buildPropsBoard } from "@/lib/props";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json(await buildPropsBoard());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Props board failed" }, { status: 500 });
  }
}
