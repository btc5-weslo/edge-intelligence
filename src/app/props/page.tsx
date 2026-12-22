"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/client";
import { Empty, fmtOdds } from "@/components/ui";

type Board = {
  oddsApiConfigured: boolean;
  emptyReason: string | null;
  events: Array<{ id: string; sport: string; matchup: string; startTime: string; status: string; source: string; updatedAt: string }>;
  props: Array<{ eventId: string; sport: string; matchup: string; player: string; market: string; line: number | null; odds: number | null; sportsbook: string | null; status: string; updatedAt: string }>;
};

export default function PropsPage() {
  const [data, setData] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<Board>("/api/props").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <Empty title="Player Props unavailable" detail={error} />;
  if (!data) return <div className="muted">Loading player-prop research…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Player Props</h1>
      <p className="muted text-sm">Prop prices are shown only when a configured odds feed returns them. Otherwise the line stays UNVERIFIED.</p>
      {data.emptyReason && <Empty title="Player prop lines UNVERIFIED" detail={data.emptyReason} />}
      <div className="panel p-4">
        <h2 className="font-semibold">Verified games for prop research</h2>
        {data.events.length === 0 ? <p className="muted mt-2 text-sm">No verified prop-eligible games on the current slate.</p> : (
          <ul className="mt-2 space-y-1 text-sm">
            {data.events.slice(0, 20).map((e) => (
              <li key={e.id}>{e.sport.toUpperCase()} · {e.matchup} · {e.status} · {e.source}</li>
            ))}
          </ul>
        )}
      </div>
      {data.props.length > 0 && (
        <div className="panel overflow-x-auto p-4">
          <table className="min-w-[720px]">
            <thead>
              <tr><th>Player</th><th>Matchup</th><th>Market</th><th>Line</th><th>Odds</th><th>Book</th></tr>
            </thead>
            <tbody>
              {data.props.slice(0, 80).map((row, idx) => (
                <tr key={`${row.eventId}-${idx}`}>
                  <td>{row.player}</td>
                  <td>{row.matchup}</td>
                  <td>{row.market}</td>
                  <td>{row.line ?? "—"}</td>
                  <td>{fmtOdds(row.odds)}</td>
                  <td>{row.sportsbook || "UNVERIFIED"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
