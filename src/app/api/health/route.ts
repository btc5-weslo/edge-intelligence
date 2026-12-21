import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  getDb();
  return NextResponse.json({ ok: true, service: "edge-intelligence", time: new Date().toISOString() });
}
