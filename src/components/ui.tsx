export function fmtPct(n: number | null | undefined, digits = 1) {
  if (n == null || Number.isNaN(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function fmtNum(n: number | null | undefined, digits = 1) {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toFixed(digits);
}

export function fmtOdds(n: number | null | undefined) {
  if (n == null) return "—";
  return n > 0 ? `+${Math.round(n)}` : `${Math.round(n)}`;
}

export function QualBadge({ value }: { value: string }) {
  const color =
    value === "premium" || value === "strong"
      ? "text-[#3dff9a] border-[#1f8f5a]"
      : value === "moderate"
        ? "text-[#6ea8ff] border-[#35598a]"
        : value === "watchlist"
          ? "text-[#f5c451] border-[#7a6230]"
          : "text-[#93a0b5]";
  return <span className={`badge ${color}`}>{value.replace("_", " ")}</span>;
}

export function GradeBadge({ grade, score }: { grade?: string; score?: number }) {
  const color = (score ?? 0) >= 80 ? "text-[#3dff9a] border-[#1f8f5a]" : (score ?? 0) >= 60 ? "text-[#f5c451] border-[#7a6230]" : "text-[#93a0b5]";
  return <span className={`badge ${color}`}>{grade || "F"}{score != null ? ` ${Math.round(score)}` : ""}</span>;
}

export function FreshBadge({ value }: { value: string }) {
  const color = value === "fresh" ? "text-[#3dff9a]" : value === "aging" ? "text-[#f5c451]" : "text-[#ff6b7a]";
  return <span className={`badge ${color}`}>{value}</span>;
}

export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="panel p-6">
      <div className="text-lg font-semibold">{title}</div>
      <p className="muted mt-2 text-sm">{detail}</p>
    </div>
  );
}
