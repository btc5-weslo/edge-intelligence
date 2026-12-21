export function brierScore(predictions: { p: number; outcome: 0 | 1 }[]): number | null {
  if (!predictions.length) return null;
  return predictions.reduce((s, r) => s + (r.p - r.outcome) ** 2, 0) / predictions.length;
}

export function logLoss(predictions: { p: number; outcome: 0 | 1 }[], eps = 1e-15): number | null {
  if (!predictions.length) return null;
  return (
    -predictions.reduce((s, r) => {
      const p = Math.min(1 - eps, Math.max(eps, r.p));
      return s + (r.outcome === 1 ? Math.log(p) : Math.log(1 - p));
    }, 0) / predictions.length
  );
}

export function calibrationCurve(
  predictions: { p: number; outcome: 0 | 1 }[],
  bins = 10,
): { bin: string; predicted: number; observed: number; count: number }[] {
  const buckets = Array.from({ length: bins }, () => ({ sumP: 0, sumY: 0, count: 0 }));
  for (const row of predictions) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor(row.p * bins)));
    buckets[idx].sumP += row.p;
    buckets[idx].sumY += row.outcome;
    buckets[idx].count++;
  }
  return buckets.map((b, i) => ({
    bin: `${(i / bins).toFixed(1)}-${((i + 1) / bins).toFixed(1)}`,
    predicted: b.count ? b.sumP / b.count : (i + 0.5) / bins,
    observed: b.count ? b.sumY / b.count : 0,
    count: b.count,
  }));
}

export function wilsonInterval(wins: number, n: number, z = 1.96): { lo: number; hi: number } | null {
  if (n <= 0) return null;
  const phat = wins / n;
  const denom = 1 + (z * z) / n;
  const center = phat + (z * z) / (2 * n);
  const margin = z * Math.sqrt((phat * (1 - phat) + (z * z) / (4 * n)) / n);
  return { lo: Math.max(0, (center - margin) / denom), hi: Math.min(1, (center + margin) / denom) };
}

export function closingLineValue(openAmerican: number, closeAmerican: number, sideImpliedOpen: number, sideImpliedClose: number): number {
  return sideImpliedClose - sideImpliedOpen + 0 * openAmerican + 0 * closeAmerican;
}
