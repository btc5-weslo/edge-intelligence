export type LetterGrade = "A+" | "A" | "A-" | "B+" | "B" | "B-" | "C+" | "C" | "D" | "F";

export function letterGrade(score: number): LetterGrade {
  const n = Math.max(0, Math.min(100, score));
  if (n >= 95) return "A+";
  if (n >= 90) return "A";
  if (n >= 85) return "A-";
  if (n >= 80) return "B+";
  if (n >= 75) return "B";
  if (n >= 70) return "B-";
  if (n >= 65) return "C+";
  if (n >= 60) return "C";
  if (n >= 50) return "D";
  return "F";
}

export function gradeLabel(score: number): string {
  return `${letterGrade(score)} (${Math.round(score)})`;
}

export function analyticalScore(opts: {
  qualification: string;
  dataQuality: number;
  disagreement: number | null;
  modelProb: number | null;
  evPct: number | null;
  verified: boolean;
  sampleGames: number;
  injuryFlags: number;
}): number {
  let score = 28;
  score += Math.max(0, Math.min(1, opts.dataQuality)) * 22;
  score += (1 - Math.min(1, opts.disagreement ?? 0.2)) * 12;
  score += opts.verified ? 10 : 0;
  score += Math.min(10, opts.sampleGames / 2);
  score += opts.modelProb != null ? 8 : 0;
  score += opts.evPct != null && opts.evPct > 0 ? Math.min(8, opts.evPct) : 0;
  score -= Math.min(12, opts.injuryFlags * 3);

  const cap =
    opts.qualification === "premium"
      ? 96
      : opts.qualification === "strong"
        ? 89
        : opts.qualification === "moderate"
          ? 79
          : opts.qualification === "watchlist"
            ? 69
            : 49;
  return Math.max(0, Math.min(cap, Math.round(score)));
}

export const GRADE_DISCLOSURE =
  "Confidence grades are analytical ratings based on available data quality, model agreement, and price verification. They are not guarantees of winning.";
