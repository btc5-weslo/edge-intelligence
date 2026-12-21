"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";

export default function SettingsPage() {
  const [status, setStatus] = useState<{ oddsApiConfigured: boolean; oddsApiMasked: string | null; notes: string[] } | null>(null);
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    getJson<typeof status>("/api/settings").then(setStatus).catch(() => undefined);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Settings and data sources</h1>
      <div className="panel p-4">
        <p className="text-sm">The Odds API key is optional. Without it, the terminal still uses ESPN public prices when those prices are posted, and it never invents missing books.</p>
        <p className="muted mt-2 text-sm">Configured: {status?.oddsApiConfigured ? `yes (${status.oddsApiMasked})` : "no"}</p>
        <div className="mt-3 flex gap-2">
          <input className="flex-1" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="ODDS_API_KEY" />
          <button
            className="primary"
            onClick={async () => {
              await postJson("/api/settings", { oddsApiKey: key });
              setSaved("Key stored server-side.");
              setStatus(await getJson("/api/settings"));
              setKey("");
            }}
          >
            Save key
          </button>
        </div>
        {saved && <p className="green mt-2 text-sm">{saved}</p>}
        <ul className="muted mt-4 space-y-1 text-sm">{(status?.notes || []).map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
    </div>
  );
}
