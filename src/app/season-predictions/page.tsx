"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/client";
import { GRADE_DISCLOSURE } from "@/lib/grading";
import { Empty, GradeBadge, fmtPct } from "@/components/ui";

type Row = {
  sport: string;
  category: string;
  prediction: string;
  grade: string;
  gradeScore: number;
  probability: number | null;
  evidence: string;
  opposing: string;
  variables: string;
  odds: string;
  status: string;
  updatedAt: string;
};

export default function SeasonPredictionsPage() {
  const [data, setData] = useState<{ updatedAt: string; projections: Row[]; notes: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<typeof data>("/api/season").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <Empty title="Season predictions unavailable" detail={error} />;
  if (!data) return <div className="muted">Loading season projections…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Upcoming Season Predictions</h1>
      <p className="muted text-sm">Projections are separated from confirmed results. {GRADE_DISCLOSURE}</p>
      {data.notes.map((n) => <p key={n} className="muted text-sm">{n}</p>)}
      <div className="space-y-3">
        {data.projections.map((row) => (
          <div key={`${row.sport}-${row.category}`} className="panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{row.sport} · {row.prediction}</div>
                <div className="muted text-xs">{row.category} · {row.status} · updated {row.updatedAt}</div>
              </div>
              <GradeBadge grade={row.grade} score={row.gradeScore} />
            </div>
            <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
              <div><span className="muted">Estimated probability:</span> {fmtPct(row.probability)}</div>
              <div><span className="muted">Best available odds:</span> {row.odds}</div>
            </div>
            <p className="mt-2 text-sm"><span className="muted">Supporting evidence:</span> {row.evidence}</p>
            <p className="mt-2 text-sm"><span className="muted">Main opposing argument:</span> {row.opposing}</p>
            <p className="muted mt-2 text-sm">Key variables: {row.variables}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
