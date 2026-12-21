"use client";

import { useState } from "react";
import { postJson } from "@/lib/client";

export default function ResearchPage() {
  const [question, setQuestion] = useState("What are the strongest NBA opportunities today?");
  const [answer, setAnswer] = useState<{ answer: string; evidence: Array<{ kind: string; text: string }> } | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Research assistant</h1>
      <p className="muted text-sm">The assistant retrieves current data before answering. Every claim is labeled verified, statistical, model, opinion, or unavailable.</p>
      <div className="panel p-4">
        <textarea className="w-full" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button
          className="primary mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              setAnswer(await postJson("/api/research", { question }));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Retrieving live data…" : "Ask"}
        </button>
      </div>
      {answer && (
        <div className="panel p-4">
          <pre className="whitespace-pre-wrap text-sm">{answer.answer}</pre>
          <div className="mt-4 space-y-1 text-xs">
            {answer.evidence.map((e) => (
              <div key={e.text}><span className="badge">{e.kind}</span> {e.text}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
