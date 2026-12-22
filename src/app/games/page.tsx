"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson } from "@/lib/client";
import { addCartLeg } from "@/lib/parlayCart";
import { SPORT_IDS } from "@/lib/sports";
import { Empty, FreshBadge, fmtOdds } from "@/components/ui";

type EventRow = {
  id: string;
  sport: string;
  league: string;
  name: string;
  startTime: string;
  statusDetail: string;
  home: { name: string; record: string | null; score: number | null };
  away: { name: string; record: string | null; score: number | null };
  markets: Array<{ market: string; selection: string; american: number | null; sportsbook: string; line: number | null }>;
  provenance: { provider: string; freshness: string; retrievedAt: string };
};

export default function GamesPage() {
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [sport, setSport] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ events: EventRow[]; errors: string[] }>("/api/slate")
      .then((d) => {
        setEvents(d.events);
        setErrors(d.errors || []);
      })
      .catch((e) => setError(e.message));
  }, []);

  const rows = useMemo(() => (events || []).filter((e) => sport === "all" || e.sport === sport), [events, sport]);

  if (error) return <Empty title="Today's Games unavailable" detail={error} />;
  if (!events) return <div className="muted">Loading verified games…</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Today&apos;s Games</h1>
      <p className="muted text-sm">Only events returned by public feeds are listed. Missing prices stay UNVERIFIED.</p>
      <select value={sport} onChange={(e) => setSport(e.target.value)}>
        <option value="all">All sports</option>
        {SPORT_IDS.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
      </select>
      {errors.length > 0 && <p className="yellow text-xs">{errors.join(" · ")}</p>}
      {rows.length === 0 ? (
        <Empty title="No verified games for this filter" detail="Offseason or unpublished cards stay empty." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((event) => {
            const ml = event.markets.filter((m) => m.market === "moneyline");
            return (
              <div key={event.id} className="panel p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{event.name}</div>
                    <div className="muted text-xs">{event.league} · {event.statusDetail} · {event.startTime ? new Date(event.startTime).toLocaleString() : "UNVERIFIED"}</div>
                  </div>
                  <FreshBadge value={event.provenance.freshness} />
                </div>
                <div className="muted mt-2 text-xs">{event.away.record || "—"} vs {event.home.record || "—"} · {event.provenance.provider}</div>
                <div className="mt-2 text-sm">{ml.map((m) => `${m.selection === "home" ? event.home.name : m.selection === "away" ? event.away.name : m.selection} ${fmtOdds(m.american)}`).join(" · ") || "Price UNVERIFIED"}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ml.filter((m) => m.american != null).map((m) => {
                    const selectionName = m.selection === "home" ? event.home.name : m.selection === "away" ? event.away.name : m.selection;
                    const id = `${event.id}:moneyline:${selectionName}`;
                    return (
                      <button
                        key={id}
                        className="ghost"
                        onClick={() => {
                          addCartLeg({
                            id,
                            eventId: event.id,
                            label: `${selectionName} · ${event.name}`,
                            american: m.american,
                            probability: null,
                            verified: true,
                            stale: event.provenance.freshness === "stale",
                            marketOpen: true,
                            sport: event.sport,
                            market: "moneyline",
                            sportsbook: m.sportsbook,
                          });
                          setAdded(id);
                        }}
                      >
                        {added === id ? "Added" : `Add ${selectionName}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
