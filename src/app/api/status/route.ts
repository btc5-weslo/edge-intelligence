import { NextResponse } from "next/server";
import { probeProviders } from "@/lib/providers";

export const runtime = "nodejs";

export async function GET() {
  const providers = await probeProviders();
  return NextResponse.json({ providers, time: new Date().toISOString() });
}
