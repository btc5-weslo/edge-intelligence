import { NextRequest, NextResponse } from "next/server";

const hits = new Map<string, { count: number; reset: number }>();

export function middleware(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();
  const ip = req.headers.get("x-forwarded-for") || "local";
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || row.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 });
    return NextResponse.next();
  }
  row.count += 1;
  if (row.count > 120) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
