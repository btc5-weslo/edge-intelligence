import { NextRequest, NextResponse } from "next/server";
import { fetchWeather } from "@/lib/providers";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lon = Number(req.nextUrl.searchParams.get("lon"));
  const venue = req.nextUrl.searchParams.get("venue") || "Venue";
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "lat and lon are required" }, { status: 400 });
  }
  return NextResponse.json(await fetchWeather(lat, lon, venue));
}
