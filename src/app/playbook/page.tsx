"use client";

import { useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client";

export default function PlaybookPage() {
  const [q, setQ] = useState("");
  const [articles, setArticles] = useState<Array<{ id: string; section: string; title: string; body: string[] }>>([]);
  const [glossary, setGlossary] = useState<Array<{ term: string; def: string }>>([]);
  const [quizOdds, setQuizOdds] = useState("150");
  const [quizAnswer, setQuizAnswer] = useState("");
  const [quizResult, setQuizResult] = useState("");

  async function load(query = q) {
    const data = await getJson<{ articles: typeof articles; glossary: typeof glossary }>(`/api/playbook?q=${encodeURIComponent(query)}`);
    setArticles(data.articles);
    setGlossary(data.glossary);
  }

  useEffect(() => {
    load("").catch(() => undefined);
    // Initial playbook load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Betting Playbook</h1>
      <p className="muted text-sm">A standalone education center. It does not depend on the picks engine.</p>
      <div className="flex gap-2">
        <input className="flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search odds, CLV, NFL, mistakes…" />
        <button className="primary" onClick={() => load()}>Search</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {articles.map((a) => (
          <article key={a.id} className="panel p-4">
            <div className="muted text-xs uppercase tracking-wide">{a.section}</div>
            <h2 className="mt-1 text-lg font-semibold">{a.title}</h2>
            {a.body.map((p) => <p key={p} className="mt-2 text-sm text-[#d5deea]">{p}</p>)}
          </article>
        ))}
      </div>
      <div className="panel p-4">
        <h2 className="font-semibold">Odds conversion challenge</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={quizOdds} onChange={(e) => setQuizOdds(e.target.value)} />
          <input value={quizAnswer} onChange={(e) => setQuizAnswer(e.target.value)} placeholder="Your implied probability %" />
          <button
            className="primary"
            onClick={async () => {
              const result = await postJson<{ implied: number }>("/api/tools", { action: "convert", american: Number(quizOdds), stake: 100 });
              const target = result.implied * 100;
              setQuizResult(Math.abs(Number(quizAnswer) - target) < 0.6 ? `Correct. Implied probability is ${target.toFixed(1)}%.` : `Not yet. Implied probability is ${target.toFixed(1)}%.`);
            }}
          >
            Check
          </button>
        </div>
        {quizResult && <p className="mt-2 text-sm">{quizResult}</p>}
      </div>
      <div className="panel p-4">
        <h2 className="mb-3 font-semibold">Dictionary</h2>
        <div className="grid gap-2 md:grid-cols-2">
          {glossary.map((g) => (
            <div key={g.term} className="text-sm"><span className="green">{g.term}</span> — {g.def}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
