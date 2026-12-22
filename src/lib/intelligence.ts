import { appendPrediction, saveSnapshot } from "./db";
import { expectedValue, impliedProbability, noVigTwoWay } from "./odds";
import {
  bayesianUpdate,
  coverProbability,
  eloExpected,
  ensemble,
  homeAdvantage,
  monteCarloWinProb,
  parseRecordGames,
  poissonMatchProbs,
  recordToWinPct,
  sportScoreLambda,
  totalOverProbability,
  winPctToElo,
} from "./models";
import { InjuryItem, Opportunity, Qualification, SportEvent } from "./types";
import { loadSlate } from "./providers";
import { analyticalScore, letterGrade } from "./grading";

const RESTRICTED_SPORTS = ["ncaab", "ncaaf", "soccer", "ufc", "tennis", "boxing", "golf", "nascar", "f1"];

function qualify(opts: {
  evPct: number | null;
  edge: number | null;
  quality: number;
  disagreement: number | null;
  freshness: Opportunity["freshness"];
  hasPrice: boolean;
  games: number;
  modelProb: number | null;
  noVigProb: number | null;
  sport: string;
  market: string;
}): Qualification {
  if (!opts.hasPrice || opts.evPct == null || opts.edge == null) return "no_bet";
  if (opts.freshness === "stale" || opts.quality < 0.55 || opts.games < 8) return "no_bet";
  if (RESTRICTED_SPORTS.includes(opts.sport)) {
    return "no_bet";
  }
  if (opts.market === "total" || opts.market === "spread") return "no_bet";
  if ((opts.disagreement ?? 0) > 0.1) return "watchlist";
  if (opts.modelProb != null && opts.noVigProb != null && Math.abs(opts.modelProb - opts.noVigProb) > 0.08) {
    return "no_bet";
  }
  if (opts.evPct > 8) return "no_bet";
  if (opts.evPct <= 0 || opts.edge < 0.015) return "no_bet";
  if (opts.evPct >= 6 && opts.edge >= 0.04 && opts.quality >= 0.8) return "premium";
  if (opts.evPct >= 3.5 && opts.edge >= 0.03) return "strong";
  if (opts.evPct >= 1.5) return "moderate";
  return "watchlist";
}

function bestPrice(event: SportEvent, market: string, selection: string) {
  const rows = event.markets.filter((m) => m.market === market && m.selection === selection && m.american != null);
  if (!rows.length) return null;
  return rows.reduce((best, row) => ((row.american as number) > (best.american as number) ? row : best));
}

function pairPrice(event: SportEvent, market: string, a: string, b: string) {
  const left = bestPrice(event, market, a);
  const right = bestPrice(event, market, b);
  return { left, right };
}

export function analyzeEvent(event: SportEvent, injuries: InjuryItem[]): Opportunity[] {
  const homePct = recordToWinPct(event.home.record);
  const awayPct = recordToWinPct(event.away.record);
  const homeGames = parseRecordGames(event.home.record);
  const awayGames = parseRecordGames(event.away.record);
  const sample = Math.min(homeGames || 0, awayGames || 0);
  const homeInj = injuries.filter((i) => i.team === event.home.name && /out|injured reserve|doubtful/i.test(i.status)).length;
  const awayInj = injuries.filter((i) => i.team === event.away.name && /out|injured reserve|doubtful/i.test(i.status)).length;
  const restricted = RESTRICTED_SPORTS.includes(event.sport);
  const qualityBase =
    event.provenance.quality *
    (sample >= 12 ? 1 : sample >= 8 ? 0.8 : 0.4) *
    (restricted ? 0.55 : 1) *
    (homePct == null || awayPct == null ? 0.4 : 1);

  let homeWin = 0.5;
  const votes = [];
  if (homePct != null && awayPct != null) {
    const eloHome = winPctToElo(homePct, homeGames);
    const eloAway = winPctToElo(awayPct, awayGames);
    const eloP = eloExpected(eloHome, eloAway, homeAdvantage(event.sport));
    votes.push({ name: "elo", probability: eloP, notes: `Season-record Elo with ${event.sport} home adjustment.` });
    const logP = 1 / (1 + Math.exp(-((homePct - awayPct) * 4 + 0.18)));
    votes.push({ name: "logistic", probability: logP, notes: "Logistic transform of win-rate differential plus home edge." });
    const bayes = bayesianUpdate(0.5, eloP, Math.max(4, sample));
    votes.push({ name: "bayes", probability: bayes, notes: "Bayesian shrinkage toward 50% when samples are small." });
    if (["soccer", "nhl", "mlb"].includes(event.sport)) {
      const pois = poissonMatchProbs(sportScoreLambda(event.sport, homePct) * 1.08, sportScoreLambda(event.sport, awayPct));
      const p = event.sport === "soccer" ? pois.home / (pois.home + pois.away) : pois.home / (pois.home + pois.away);
      votes.push({ name: "poisson", probability: p, notes: "Independent Poisson scoring model using season strength as a scoring prior." });
    }
    const ens = ensemble(votes);
    const mc = monteCarloWinProb(ens.probability, 2500, mulberry32(hash(event.id)));
    votes.push({ name: "montecarlo", probability: mc.home, notes: `Monte Carlo confirmation, stderr ${mc.stderr.toFixed(3)}.` });
    homeWin = ensemble(votes).probability;
  }

  if (homeInj + awayInj > 0) {
    homeWin = Math.min(0.95, Math.max(0.05, homeWin + (awayInj - homeInj) * 0.012));
  }

  const ens = votes.length ? ensemble(votes) : { probability: 0.5, disagreement: 1, penalty: 0.12 };
  const opportunities: Opportunity[] = [];
  const ml = pairPrice(event, "moneyline", "home", "away");
  opportunities.push(
    buildOpp({
      event,
      market: "moneyline",
      selection: event.home.name,
      price: ml.left,
      oppPrice: ml.right,
      modelProb: homeWin,
      disagreement: ens.disagreement,
      quality: qualityBase - (homePct == null ? 0.25 : 0),
      sample,
      votes,
      extraRisks: homeInj ? [`${homeInj} material ${event.home.name} injuries listed.`] : [],
    }),
  );
  opportunities.push(
    buildOpp({
      event,
      market: "moneyline",
      selection: event.away.name,
      price: ml.right,
      oppPrice: ml.left,
      modelProb: 1 - homeWin,
      disagreement: ens.disagreement,
      quality: qualityBase - (awayPct == null ? 0.25 : 0),
      sample,
      votes,
      extraRisks: awayInj ? [`${awayInj} material ${event.away.name} injuries listed.`] : [],
    }),
  );

  const spread = pairPrice(event, "spread", "home", "away");
  if (spread.left?.line != null) {
    const p = coverProbability(homeWin, spread.left.line, event.sport);
    opportunities.push(
      buildOpp({
        event,
        market: "spread",
        selection: `${event.home.name} ${spread.left.line > 0 ? "+" : ""}${spread.left.line}`,
        price: spread.left,
        oppPrice: spread.right,
        modelProb: p,
        disagreement: ens.disagreement,
        quality: qualityBase,
        sample,
        votes,
        extraRisks: ["Spread cover probability is a margin mapping, not a guaranteed ATS rate."],
      }),
    );
  }

  const total = pairPrice(event, "total", "over", "under");
  if (total.left?.line != null && homePct != null && awayPct != null) {
    const lambda = sportScoreLambda(event.sport, homePct) + sportScoreLambda(event.sport, awayPct);
    const overP = totalOverProbability(lambda, total.left.line, event.sport);
    opportunities.push(
      buildOpp({
        event,
        market: "total",
        selection: `Over ${total.left.line}`,
        price: total.left,
        oppPrice: total.right,
        modelProb: overP,
        disagreement: ens.disagreement,
        quality: qualityBase * 0.9,
        sample,
        votes,
        extraRisks: ["Totals use a scoring prior from season strength; pace and weather can invalidate it."],
      }),
    );
    opportunities.push(
      buildOpp({
        event,
        market: "total",
        selection: `Under ${total.left.line}`,
        price: total.right,
        oppPrice: total.left,
        modelProb: 1 - overP,
        disagreement: ens.disagreement,
        quality: qualityBase * 0.9,
        sample,
        votes,
        extraRisks: ["Totals use a scoring prior from season strength; pace and weather can invalidate it."],
      }),
    );
  }

  if (["ufc", "tennis", "boxing", "golf", "nascar", "f1"].includes(event.sport) && sample < 5) {
    for (const opp of opportunities) {
      opp.qualification = "no_bet";
      opp.reasons.push("Restricted model: insufficient verified fighter/player sample for a qualified wager.");
    }
  }

  return opportunities;
}

function buildOpp(input: {
  event: SportEvent;
  market: string;
  selection: string;
  price: ReturnType<typeof bestPrice>;
  oppPrice: ReturnType<typeof bestPrice>;
  modelProb: number;
  disagreement: number;
  quality: number;
  sample: number;
  votes: Opportunity["models"];
  extraRisks: string[];
}): Opportunity {
  const american = input.price?.american ?? null;
  const implied = american != null ? impliedProbability(american) : null;
  let noVig: number | null = null;
  if (american != null && input.oppPrice?.american != null) {
    const fair = noVigTwoWay(american, input.oppPrice.american);
    noVig = fair.a;
  }
  const restrictedMarket = input.market !== "moneyline" || RESTRICTED_SPORTS.includes(input.event.sport);
  const publishedModel = restrictedMarket ? null : input.modelProb;
  const divergent = publishedModel != null && noVig != null && Math.abs(publishedModel - noVig) > 0.08;
  const rawEv = american != null && publishedModel != null && !divergent ? expectedValue(publishedModel, american) : null;
  const implausibleEv = rawEv != null && rawEv.evPct > 8;
  const ev = implausibleEv ? null : rawEv;
  const edge = publishedModel == null || divergent || implausibleEv ? null : noVig != null ? publishedModel - noVig : implied != null ? publishedModel - implied : null;
  const freshness = input.event.provenance.freshness;
  const qualification = qualify({
    evPct: rawEv?.evPct ?? null,
    edge: publishedModel == null || noVig == null ? null : publishedModel - noVig,
    quality: input.quality,
    disagreement: input.disagreement,
    freshness,
    hasPrice: american != null,
    games: input.sample,
    modelProb: input.modelProb,
    noVigProb: noVig,
    sport: input.event.sport,
    market: input.market,
  });
  const awaySide = input.selection === input.event.away.name || input.selection.startsWith(`${input.event.away.name} `);
  const reasons = [
    publishedModel == null
      ? "Independent probability is withheld for this market or sport until stronger verified inputs exist."
      : `Independent model probability ${(publishedModel * 100).toFixed(1)}% versus ${
          noVig != null ? `no-vig market ${(noVig * 100).toFixed(1)}%` : "no paired market price"
        }.`,
    publishedModel == null
      ? "Sub-model votes stay hidden while the independent probability is withheld."
      : input.votes.map((v) => `${v.name}: ${(((awaySide ? 1 - v.probability : v.probability) * 100).toFixed(1))}% for ${input.selection}`).join(" · ") || "No independent votes.",
  ];
  if (qualification === "no_bet") {
    reasons.push("NO BET: no demonstrated edge, missing price, restricted market, implausible model-market gap, or insufficient data.");
  }
  if (divergent || implausibleEv) {
    reasons.push("EV is withheld because the record-only model diverges too far from the no-vig market to treat as a demonstrated edge.");
  }
  if (input.market !== "moneyline") {
    reasons.push("Spread and total markets stay unqualified until scoring, pace, or efficiency feeds are verified.");
  }
  if (RESTRICTED_SPORTS.includes(input.event.sport)) {
    reasons.push("This sport module is restricted: season record alone is not treated as a demonstrated betting edge.");
  }
  const gradeScore = analyticalScore({
    qualification,
    dataQuality: input.quality,
    disagreement: input.disagreement,
    modelProb: publishedModel,
    evPct: ev?.evPct ?? null,
    verified: Boolean(input.price),
    sampleGames: input.sample,
    injuryFlags: input.extraRisks.length,
  });
  const risks = [
    "Model probabilities are estimates, not verified facts.",
    input.disagreement > 0.08 ? "Independent models disagree; confidence is reduced." : "Model disagreement is currently limited.",
    ...input.extraRisks,
  ];
  return {
    id: `${input.event.id}:${input.market}:${input.selection}`,
    eventId: input.event.id,
    sport: input.event.sport,
    league: input.event.league,
    eventName: input.event.name,
    startTime: input.event.startTime,
    market: input.market,
    selection: input.selection,
    sportsbook: input.price?.sportsbook ?? null,
    american,
    line: input.price?.line ?? null,
    impliedProb: implied,
    noVigProb: noVig,
    modelProb: publishedModel,
    adjustedProb: publishedModel,
    edge,
    evPct: ev?.evPct ?? null,
    disagreement: input.disagreement,
    confidence: Math.max(0.15, Math.min(0.85, input.quality * (1 - input.disagreement))),
    dataQuality: input.quality,
    qualification,
    models: input.votes,
    reasons,
    risks,
    invalidateIf: [
      "A material injury or lineup change is confirmed.",
      "The available price moves through the model's fair line.",
      "The market is suspended or the event is postponed.",
    ],
    freshness,
    verifiedAt: input.price ? input.event.provenance.lastVerifiedAt : null,
    gradeScore,
    grade: letterGrade(gradeScore),
    sources: `${input.event.provenance.provider}${input.price?.sportsbook ? ` · ${input.price.sportsbook}` : " · price UNVERIFIED"}`,
    supportingAnalysis: reasons.join(" "),
  };
}

export async function buildIntelligence(date?: string) {
  const slate = await loadSlate(date);
  saveSnapshot("slate", date || "today", { count: slate.events.length, errors: slate.errors, retrievedAt: new Date().toISOString() });
  const opportunities = slate.events.flatMap((event) => analyzeEvent(event, slate.injuries));
  const ranked = [...opportunities].sort((a, b) => rankScore(b) - rankScore(a));
  for (const opp of ranked.filter((o) => o.qualification !== "no_bet").slice(0, 25)) {
    appendPrediction({
      id: `${opp.id}:${(opp.startTime || "").slice(0, 10)}`,
      sport: opp.sport,
      eventId: opp.eventId,
      eventName: opp.eventName,
      market: opp.market,
      selection: opp.selection,
      american: opp.american,
      modelProb: opp.modelProb,
      evPct: opp.evPct,
      qualification: opp.qualification,
      snapshot: opp,
      sources: { sportsbook: opp.sportsbook, verifiedAt: opp.verifiedAt },
    });
  }
  const briefing = buildBriefing(slate.events, slate.injuries, ranked, slate.errors);
  return { ...slate, opportunities, ranked, briefing };
}

export function rankScore(o: Opportunity): number {
  if (o.qualification === "no_bet") return -100 + (o.gradeScore ?? 0) / 10;
  return (
    (o.modelProb ?? 0) * 25 +
    Math.max(0, o.evPct ?? 0) * 1.5 +
    o.dataQuality * 20 +
    (1 - (o.disagreement ?? 0.2)) * 15 +
    (o.american != null ? 8 : 0) +
    o.gradeScore
  );
}

function buildBriefing(events: SportEvent[], injuries: InjuryItem[], ranked: Opportunity[], errors: string[]) {
  const live = events.filter((e) => e.status === "live");
  const upcoming = events.filter((e) => e.status === "scheduled");
  const finals = events.filter((e) => e.status === "final");
  const qualified = ranked.filter((o) => o.qualification === "premium" || o.qualification === "strong" || o.qualification === "moderate");
  const moves = events.flatMap((e) =>
    e.markets
      .filter((m) => m.openAmerican != null && m.american != null && Math.abs((m.american || 0) - (m.openAmerican || 0)) >= 15)
      .map((m) => `${e.name}: ${m.market} ${m.selection} moved from ${m.openAmerican} to ${m.american} (${m.sportsbook})`),
  );
  return {
    generatedAt: new Date().toISOString(),
    headline: events.length
      ? `${events.length} verified events on the slate · ${live.length} live · ${qualified.length} qualified analytical spots`
      : "No verified events are posted for this date.",
    counts: { events: events.length, live: live.length, upcoming: upcoming.length, final: finals.length, injuries: injuries.length },
    importantGames: upcoming.slice(0, 8).map((e) => ({ name: e.name, startTime: e.startTime, league: e.league, status: e.statusDetail })),
    injuries: injuries.slice(0, 12),
    lineMoves: moves.slice(0, 10),
    opportunities: qualified.slice(0, 8),
    researchNotes: [
      qualified.length ? "Qualified spots cleared price, sample, and disagreement checks." : "No selection currently clears the qualification rules. The honest output is NO BET.",
      errors.length ? `Provider issues: ${errors.join(" | ")}` : "Primary public providers responded.",
      "Market movement is reported as observed prices, not as claimed sharp action.",
    ],
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
