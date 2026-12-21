const cache = new Map<string, { expires: number; value: unknown }>();

export async function fetchJson<T>(
  url: string,
  opts: { ttlMs?: number; headers?: Record<string, string>; timeoutMs?: number } = {},
): Promise<{ data: T; status: number; latencyMs: number }> {
  const ttl = opts.ttlMs ?? 45_000;
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) {
    return { data: hit.value as T, status: 200, latencyMs: 0 };
  }
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 12_000);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "EdgeIntelligence/1.0 (research terminal)",
        ...(opts.headers || {}),
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let data: T;
    try {
      data = JSON.parse(text) as T;
    } catch {
      throw new Error(`Non-JSON response from ${url} (${res.status})`);
    }
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} from ${url}`) as Error & { status: number; body: unknown };
      err.status = res.status;
      err.body = data;
      throw err;
    }
    cache.set(url, { expires: Date.now() + ttl, value: data });
    return { data, status: res.status, latencyMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

export function freshnessFor(retrievedAt: string, kind: "odds" | "injury" | "score" | "stats"): "fresh" | "aging" | "stale" {
  const ageMin = (Date.now() - new Date(retrievedAt).getTime()) / 60000;
  const limits = {
    odds: { fresh: 10, aging: 45 },
    injury: { fresh: 180, aging: 720 },
    score: { fresh: 5, aging: 20 },
    stats: { fresh: 360, aging: 1440 },
  }[kind];
  if (ageMin <= limits.fresh) return "fresh";
  if (ageMin <= limits.aging) return "aging";
  return "stale";
}
