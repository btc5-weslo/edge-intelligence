import { fetchJson, freshnessFor } from "./http";
import { LEAGUES, SOCCER_COMPETITIONS, TENNIS_TOURS, leagueById } from "./sports";
import { GameStatus, InjuryItem, MarketPrice, Provenance, ProviderStatus, SportEvent, SportId, WeatherReport } from "./types";
import { lookupVenue } from "./venues";
import { getSetting } from "./db";

const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

function nowIso() {
  return new Date().toISOString();
}

function provenance(provider: string, sourceRef: string, kind: "odds" | "injury" | "score" | "stats", quality: number): Provenance {
  const retrievedAt = nowIso();
  return {
    provider,
    sourceRef,
    retrievedAt,
    lastVerifiedAt: retrievedAt,
    freshness: freshnessFor(retrievedAt, kind),
    quality,
    timezone: "UTC",
  };
}

function mapStatus(name?: string, state?: string): GameStatus {
  const n = `${name || ""} ${state || ""}`.toLowerCase();
  if (n.includes("final") || n.includes("full_time") || n.includes("status_final")) return "final";
  if (n.includes("in_progress") || n.includes("inprogress") || n.includes("live") || n.includes("halftime")) return "live";
  if (n.includes("postpone") || n.includes("cancel")) return "postponed";
  if (n.includes("sched") || n.includes("pre")) return "scheduled";
  return "unknown";
}

function parseAmerican(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace("+", ""));
  return Number.isFinite(n) && n !== 0 ? n : null;
}

function espnOdds(competition: Record<string, unknown>, bookFallback = "DraftKings via ESPN"): MarketPrice[] {
  const oddsArr = (competition.odds as Record<string, unknown>[] | undefined) || [];
  const markets: MarketPrice[] = [];
  for (const raw of oddsArr) {
    const provider = ((raw.provider as { displayName?: string; name?: string } | undefined)?.displayName ||
      (raw.provider as { name?: string } | undefined)?.name ||
      bookFallback) as string;
    const ml = raw.moneyline as Record<string, { close?: { odds?: string }; open?: { odds?: string } }> | undefined;
    if (ml?.home?.close?.odds || ml?.away?.close?.odds) {
      markets.push({
        sportsbook: provider,
        market: "moneyline",
        selection: "home",
        american: parseAmerican(ml.home?.close?.odds),
        line: null,
        openAmerican: parseAmerican(ml.home?.open?.odds),
        openLine: null,
      });
      markets.push({
        sportsbook: provider,
        market: "moneyline",
        selection: "away",
        american: parseAmerican(ml.away?.close?.odds),
        line: null,
        openAmerican: parseAmerican(ml.away?.open?.odds),
        openLine: null,
      });
    }
    const spread = raw.pointSpread as
      | Record<string, { close?: { odds?: string; line?: string }; open?: { odds?: string; line?: string } }>
      | undefined;
    if (spread?.home?.close?.line || raw.spread != null) {
      markets.push({
        sportsbook: provider,
        market: "spread",
        selection: "home",
        american: parseAmerican(spread?.home?.close?.odds) ?? -110,
        line: spread?.home?.close?.line != null ? Number(spread.home.close.line) : Number(raw.spread),
        openAmerican: parseAmerican(spread?.home?.open?.odds),
        openLine: spread?.home?.open?.line != null ? Number(spread.home.open.line) : null,
      });
      markets.push({
        sportsbook: provider,
        market: "spread",
        selection: "away",
        american: parseAmerican(spread?.away?.close?.odds) ?? -110,
        line: spread?.away?.close?.line != null ? Number(spread.away.close.line) : raw.spread != null ? -Number(raw.spread) : null,
        openAmerican: parseAmerican(spread?.away?.open?.odds),
        openLine: spread?.away?.open?.line != null ? Number(spread.away.open.line) : null,
      });
    }
    const total = raw.total as
      | { over?: { close?: { odds?: string; line?: string }; open?: { line?: string } }; under?: { close?: { odds?: string; line?: string } } }
      | undefined;
    const ou = raw.overUnder != null ? Number(raw.overUnder) : null;
    if (total?.over?.close?.line || ou != null) {
      const line = total?.over?.close?.line != null ? Number(String(total.over.close.line).replace(/[ou]/gi, "")) : ou;
      markets.push({
        sportsbook: provider,
        market: "total",
        selection: "over",
        american: parseAmerican(total?.over?.close?.odds) ?? -110,
        line,
        openAmerican: null,
        openLine: total?.over?.open?.line != null ? Number(String(total.over.open.line).replace(/[ou]/gi, "")) : null,
      });
      markets.push({
        sportsbook: provider,
        market: "total",
        selection: "under",
        american: parseAmerican(total?.under?.close?.odds) ?? -110,
        line,
        openAmerican: null,
        openLine: null,
      });
    }
  }
  return markets.filter((m) => m.american != null || m.line != null);
}

function competitor(raw: Record<string, unknown>, fallbackHome: boolean) {
  const team = (raw.team as Record<string, unknown>) || (raw.athlete as Record<string, unknown>) || {};
  const records = (raw.records as { summary?: string; type?: string }[]) || [];
  const overall = records.find((r) => r.type === "total" || r.type === "overall") || records[0];
  const score = raw.score == null || raw.score === "" ? null : Number(raw.score);
  return {
    id: String(team.id || raw.id || ""),
    name: String(team.displayName || team.fullName || team.name || "Unknown"),
    abbr: String(team.abbreviation || team.shortName || ""),
    score: Number.isFinite(score as number) ? (score as number) : null,
    record: overall?.summary || null,
    winner: typeof raw.winner === "boolean" ? raw.winner : null,
    logo: ((team.logo as string) || ((team.logos as { href?: string }[]) || [])[0]?.href) ?? undefined,
    homeAway: String(raw.homeAway || (fallbackHome ? "home" : "away")),
  };
}

function dayKey(value: string | undefined): string {
  return (value || "").slice(0, 10);
}

function overlapsDay(start: string | undefined, end: string | undefined, day: string): boolean {
  const from = dayKey(start);
  const to = dayKey(end) || from;
  return Boolean(from) && from <= day && day <= to;
}

function mapEspnCompetition(
  sport: SportId,
  def: NonNullable<ReturnType<typeof leagueById>>,
  event: Record<string, unknown>,
  competition: Record<string, unknown>,
  url: string,
  leagueName: string,
  matchId?: string,
): SportEvent {
  const competitors = ((competition.competitors as Record<string, unknown>[]) || []).map((c, i) => competitor(c, i === 0));
  const field = Boolean(def.fieldEvent) && competitors.length > 2;
  const leader = competitors[0];
  const home = field ? leader : competitors.find((c) => c.homeAway === "home") || competitors[0];
  const away = field
    ? { id: "field", name: "Field", abbr: "FLD", score: null, record: null, winner: null, homeAway: "away" }
    : competitors.find((c) => c.homeAway === "away") || competitors[1] || competitors[0];
  const venue = ((competition.venue || event.venue) as { fullName?: string; address?: { city?: string; state?: string } }) || {};
  const coords = lookupVenue(venue.fullName || null);
  const statusType = (((competition.status || event.status) as { type?: { name?: string; state?: string; detail?: string } }) || {}).type;
  const homeName = home?.name || "Home";
  const awayName = away?.name || "Away";
  return {
    id: `${sport}:${matchId || event.id}`,
    providerEventId: String(matchId || event.id),
    sport,
    league: leagueName,
    name: field
      ? String(event.name || event.shortName || leagueName)
      : sport === "tennis"
        ? String(`${awayName} vs ${homeName}`)
        : String(event.name || event.shortName || `${awayName} at ${homeName}`),
    startTime: String(competition.date || event.date || ""),
    status: mapStatus(statusType?.name, statusType?.state),
    statusDetail: String(statusType?.detail || statusType?.name || ""),
    home: home || { id: "", name: "Home", abbr: "", score: null, record: null, winner: null },
    away: away || { id: "", name: "Away", abbr: "", score: null, record: null, winner: null },
    venue: venue.fullName || null,
    venueCity: venue.address?.city || null,
    venueState: venue.address?.state || null,
    venueLat: coords?.lat ?? null,
    venueLon: coords?.lon ?? null,
    indoor: coords?.indoor ?? def.indoorDefault,
    markets: espnOdds(competition),
    provenance: provenance("ESPN", url, "score", 0.86),
  };
}

export async function fetchEspnScoreboard(sport: SportId, date?: string, leagueOverride?: string, leagueName?: string): Promise<SportEvent[]> {
  const def = leagueById(sport);
  if (!def) return [];
  if (sport === "boxing") {
    throw new Error("UNVERIFIED: ESPN public boxing scoreboard is not available");
  }
  const league = leagueOverride || def.espnLeague;
  const label = leagueName || (leagueOverride ? SOCCER_COMPETITIONS.find((s) => s.league === leagueOverride)?.name || leagueOverride : def.name);
  const params = new URLSearchParams();
  if (date) params.set("dates", date.replaceAll("-", ""));
  if (sport === "ncaab") params.set("groups", "50");
  let url = `${ESPN}/${def.espnSport}/${league}/scoreboard${params.toString() ? `?${params}` : ""}`;
  let { data } = await fetchJson<{ events?: Record<string, unknown>[] }>(url, { ttlMs: 40_000 });
  let usedFallback = false;
  if (date && !(data.events || []).length && (def.fieldEvent || sport === "tennis")) {
    url = `${ESPN}/${def.espnSport}/${league}/scoreboard`;
    data = (await fetchJson<{ events?: Record<string, unknown>[] }>(url, { ttlMs: 40_000 })).data;
    usedFallback = true;
  }
  const rows: SportEvent[] = [];
  for (const event of data.events || []) {
    const groupings = (event.groupings as { competitions?: Record<string, unknown>[] }[]) || [];
    const competitions = ((event.competitions as Record<string, unknown>[]) || []).length
      ? ((event.competitions as Record<string, unknown>[]) || [])
      : groupings.flatMap((g) => g.competitions || []);
    if (!competitions.length) continue;
    if (sport === "tennis" || groupings.length) {
      for (const competition of competitions) {
        const mapped = mapEspnCompetition(sport, def, event, competition, url, label, String(competition.id || event.id));
        if (!date || !usedFallback || dayKey(mapped.startTime) === date) rows.push(mapped);
      }
      continue;
    }
    const competition = competitions[0];
    const mapped = mapEspnCompetition(sport, def, event, competition, url, label);
    if (usedFallback && date && !overlapsDay(String(event.date || mapped.startTime), String(event.endDate || event.date || ""), date) && mapped.status !== "live") {
      continue;
    }
    rows.push(mapped);
  }
  return rows;
}

export async function fetchEspnInjuries(sport: SportId): Promise<InjuryItem[]> {
  const def = leagueById(sport);
  if (!def || ["soccer", "tennis", "ufc", "boxing", "golf", "nascar", "f1"].includes(sport)) return [];
  const url = `${ESPN}/${def.espnSport}/${def.espnLeague}/injuries`;
  try {
    const { data } = await fetchJson<{ injuries?: { displayName?: string; injuries?: Record<string, unknown>[] }[] }>(url, {
      ttlMs: 10 * 60_000,
    });
    const items: InjuryItem[] = [];
    for (const team of data.injuries || []) {
      for (const inj of team.injuries || []) {
        const athlete = (inj.athlete as { displayName?: string }) || {};
        items.push({
          athlete: athlete.displayName || String(inj.athlete || "Unknown"),
          team: team.displayName || "Unknown",
          status: String(inj.status || inj.type || "Unknown"),
          detail: String((inj.details as { type?: string; detail?: string } | undefined)?.type || inj.longComment || inj.shortComment || ""),
          sport,
          provenance: provenance("ESPN", url, "injury", 0.8),
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

export async function fetchMlbSchedule(date: string): Promise<SportEvent[]> {
  const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=${date}&hydrate=probablePitcher,linescore,team,venue`;
  const { data } = await fetchJson<{ dates?: { games?: Record<string, unknown>[] }[] }>(url, { ttlMs: 40_000 });
  const games = data.dates?.[0]?.games || [];
  return games.map((g) => {
    const teams = g.teams as { home?: Record<string, unknown>; away?: Record<string, unknown> };
    const homeTeam = (teams.home?.team as { id?: number; name?: string; abbreviation?: string }) || {};
    const awayTeam = (teams.away?.team as { id?: number; name?: string; abbreviation?: string }) || {};
    const venue = (g.venue as { name?: string }) || {};
    const status = String((g.status as { abstractGameState?: string; detailedState?: string })?.abstractGameState || "");
    return {
      id: `mlb:mlb-${g.gamePk}`,
      providerEventId: String(g.gamePk),
      sport: "mlb" as const,
      league: "MLB",
      name: `${awayTeam.name} at ${homeTeam.name}`,
      startTime: String(g.gameDate || ""),
      status: mapStatus(status, String((g.status as { detailedState?: string })?.detailedState || "")),
      statusDetail: String((g.status as { detailedState?: string })?.detailedState || status),
      home: {
        id: String(homeTeam.id || ""),
        name: homeTeam.name || "Home",
        abbr: homeTeam.abbreviation || "",
        score: teams.home?.score == null ? null : Number(teams.home.score),
        record: teams.home?.leagueRecord
          ? `${(teams.home.leagueRecord as { wins: number }).wins}-${(teams.home.leagueRecord as { losses: number }).losses}`
          : null,
        winner: (teams.home?.isWinner as boolean) ?? null,
      },
      away: {
        id: String(awayTeam.id || ""),
        name: awayTeam.name || "Away",
        abbr: awayTeam.abbreviation || "",
        score: teams.away?.score == null ? null : Number(teams.away.score),
        record: teams.away?.leagueRecord
          ? `${(teams.away.leagueRecord as { wins: number }).wins}-${(teams.away.leagueRecord as { losses: number }).losses}`
          : null,
        winner: (teams.away?.isWinner as boolean) ?? null,
      },
      venue: venue.name || null,
      venueCity: null,
      venueState: null,
      venueLat: lookupVenue(venue.name || null)?.lat ?? null,
      venueLon: lookupVenue(venue.name || null)?.lon ?? null,
      indoor: false,
      markets: [],
      provenance: provenance("MLB Stats API", url, "score", 0.95),
    };
  });
}

export async function fetchNhlScore(date: string): Promise<SportEvent[]> {
  const url = `https://api-web.nhle.com/v1/score/${date}`;
  const { data } = await fetchJson<{ games?: Record<string, unknown>[] }>(url, { ttlMs: 40_000 });
  return (data.games || []).map((g) => {
    const home = g.homeTeam as { id?: number; name?: { default?: string }; abbrev?: string; score?: number };
    const away = g.awayTeam as { id?: number; name?: { default?: string }; abbrev?: string; score?: number };
    const state = String(g.gameState || "");
    return {
      id: `nhl:nhl-${g.id}`,
      providerEventId: String(g.id),
      sport: "nhl" as const,
      league: "NHL",
      name: `${away?.name?.default || away?.abbrev} at ${home?.name?.default || home?.abbrev}`,
      startTime: String(g.startTimeUTC || ""),
      status: mapStatus(state, state),
      statusDetail: state,
      home: {
        id: String(home?.id || ""),
        name: home?.name?.default || home?.abbrev || "Home",
        abbr: home?.abbrev || "",
        score: home?.score ?? null,
        record: null,
        winner: null,
      },
      away: {
        id: String(away?.id || ""),
        name: away?.name?.default || away?.abbrev || "Away",
        abbr: away?.abbrev || "",
        score: away?.score ?? null,
        record: null,
        winner: null,
      },
      venue: ((g.venue as { default?: string }) || {}).default || null,
      venueCity: null,
      venueState: null,
      venueLat: null,
      venueLon: null,
      indoor: true,
      markets: [],
      provenance: provenance("NHL API", url, "score", 0.95),
    };
  });
}

export function oddsApiKey(): string | null {
  return process.env.ODDS_API_KEY || getSetting("ODDS_API_KEY");
}

export async function fetchOddsApi(sport: SportId): Promise<{ events: { home: string; away: string; commence: string; markets: MarketPrice[] }[]; error?: string }> {
  const key = oddsApiKey();
  const def = leagueById(sport);
  if (!key) return { events: [], error: "The Odds API key is not configured." };
  if (!def?.oddsKey) return { events: [], error: "No Odds API mapping for this sport." };
  const url = `https://api.the-odds-api.com/v4/sports/${def.oddsKey}/odds?regions=us&markets=h2h,spreads,totals&oddsFormat=american`;
  try {
    const { data } = await fetchJson<
      {
        home_team: string;
        away_team: string;
        commence_time: string;
        bookmakers: { title: string; markets: { key: string; outcomes: { name: string; price: number; point?: number }[] }[] }[];
      }[]
    >(`${url}&apiKey=${encodeURIComponent(key)}`, { ttlMs: 60_000 });
    return {
      events: data.map((ev) => {
        const markets: MarketPrice[] = [];
        for (const book of ev.bookmakers || []) {
          for (const m of book.markets || []) {
            for (const o of m.outcomes || []) {
              const market = m.key === "h2h" ? "moneyline" : m.key === "spreads" ? "spread" : m.key === "totals" ? "total" : m.key;
              let selection = o.name;
              if (market === "moneyline" || market === "spread") {
                selection = o.name === ev.home_team ? "home" : o.name === ev.away_team ? "away" : o.name;
              } else if (market === "total") {
                selection = o.name.toLowerCase();
              }
              markets.push({
                sportsbook: book.title,
                market,
                selection,
                american: o.price,
                line: o.point ?? null,
                openAmerican: null,
                openLine: null,
              });
            }
          }
        }
        return { home: ev.home_team, away: ev.away_team, commence: ev.commence_time, markets };
      }),
    };
  } catch (err) {
    return { events: [], error: err instanceof Error ? err.message : "Odds API request failed" };
  }
}

export async function fetchWeather(lat: number, lon: number, venue: string): Promise<WeatherReport> {
  const retrievedAt = nowIso();
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,precipitation,weather_code&temperature_unit=fahrenheit&wind_speed_unit=mph`;
    const { data } = await fetchJson<{ current?: { temperature_2m?: number; wind_speed_10m?: number; precipitation?: number } }>(url, {
      ttlMs: 15 * 60_000,
    });
    return {
      venue,
      source: "Open-Meteo",
      temperatureF: data.current?.temperature_2m ?? null,
      windMph: data.current?.wind_speed_10m ?? null,
      precipProb: data.current?.precipitation ?? null,
      summary: "Current venue conditions from Open-Meteo.",
      retrievedAt,
      ok: true,
      message: "ok",
    };
  } catch (err) {
    try {
      const point = await fetchJson<{ properties?: { forecastHourly?: string } }>(
        `https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`,
        { ttlMs: 30 * 60_000, headers: { "User-Agent": "EdgeIntelligence/1.0 (research; contact@local)" } },
      );
      const hourlyUrl = point.data.properties?.forecastHourly;
      if (!hourlyUrl) throw new Error("NWS hourly forecast unavailable");
      const hourly = await fetchJson<{ properties?: { periods?: { temperature?: number; windSpeed?: string; shortForecast?: string; probabilityOfPrecipitation?: { value?: number } }[] } }>(
        hourlyUrl,
        { ttlMs: 15 * 60_000, headers: { "User-Agent": "EdgeIntelligence/1.0 (research; contact@local)" } },
      );
      const period = hourly.data.properties?.periods?.[0];
      const wind = period?.windSpeed ? Number(String(period.windSpeed).split(" ")[0]) : null;
      return {
        venue,
        source: "NWS (Open-Meteo unavailable)",
        temperatureF: period?.temperature ?? null,
        windMph: Number.isFinite(wind as number) ? wind : null,
        precipProb: period?.probabilityOfPrecipitation?.value ?? null,
        summary: period?.shortForecast || "NWS hourly forecast",
        retrievedAt,
        ok: true,
        message: err instanceof Error ? err.message : "Open-Meteo failed; used NWS fallback",
      };
    } catch (fallbackErr) {
      return {
        venue,
        source: "none",
        temperatureF: null,
        windMph: null,
        precipProb: null,
        summary: "Weather unavailable",
        retrievedAt,
        ok: false,
        message: fallbackErr instanceof Error ? fallbackErr.message : "Weather providers failed",
      };
    }
  }
}

export async function probeProviders(): Promise<ProviderStatus[]> {
  const checked = nowIso();
  const checks: ProviderStatus[] = [];
  const run = async (id: string, name: string, requiresKey: boolean, configured: boolean, fn: () => Promise<void>) => {
    const started = Date.now();
    try {
      await fn();
      checks.push({
        id,
        name,
        requiresKey,
        configured,
        ok: true,
        message: "Reachable",
        lastCheckedAt: checked,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      checks.push({
        id,
        name,
        requiresKey,
        configured,
        ok: false,
        message: err instanceof Error ? err.message : "Failed",
        lastCheckedAt: checked,
        latencyMs: Date.now() - started,
      });
    }
  };

  await run("espn", "ESPN public scoreboard", false, true, async () => {
    await fetchJson(`${ESPN}/basketball/nba/scoreboard`, { ttlMs: 20_000 });
  });
  await run("mlb", "Official MLB Stats API", false, true, async () => {
    await fetchJson("https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=2026&standingsTypes=regularSeason", { ttlMs: 60_000 });
  });
  await run("nhl", "Official NHL API", false, true, async () => {
    await fetchJson("https://api-web.nhle.com/v1/score/now", { ttlMs: 20_000 });
  });
  await run("open-meteo", "Open-Meteo", false, true, async () => {
    await fetchJson("https://api.open-meteo.com/v1/forecast?latitude=39.05&longitude=-94.48&current=temperature_2m", { ttlMs: 20_000 });
  });
  await run("nws", "National Weather Service", false, true, async () => {
    await fetchJson("https://api.weather.gov/points/39.0489,-94.4839", {
      ttlMs: 60_000,
      headers: { "User-Agent": "EdgeIntelligence/1.0 (research; contact@local)" },
    });
  });
  const key = oddsApiKey();
  if (!key) {
    checks.push({
      id: "odds-api",
      name: "The Odds API",
      requiresKey: true,
      configured: false,
      ok: false,
      message: "Optional key ODDS_API_KEY is not configured. ESPN public prices remain available when posted.",
      lastCheckedAt: checked,
      latencyMs: null,
    });
  } else {
    await run("odds-api", "The Odds API", true, true, async () => {
      await fetchJson(`https://api.the-odds-api.com/v4/sports?apiKey=${encodeURIComponent(key)}`, { ttlMs: 60_000 });
    });
  }
  return checks;
}

export async function loadSlate(date?: string): Promise<{ events: SportEvent[]; injuries: InjuryItem[]; errors: string[] }> {
  const day = date || new Date().toISOString().slice(0, 10);
  const errors: string[] = [];
  const events: SportEvent[] = [];
  const injuries: InjuryItem[] = [];

  const jobs: Promise<void>[] = [];
  for (const league of LEAGUES) {
    jobs.push(
      (async () => {
        try {
          if (league.id === "soccer") {
            for (const comp of SOCCER_COMPETITIONS) {
              const rows = await fetchEspnScoreboard("soccer", day, comp.league, comp.name);
              events.push(...rows);
            }
          } else if (league.id === "tennis") {
            for (const tour of TENNIS_TOURS) {
              const rows = await fetchEspnScoreboard("tennis", day, tour.league, tour.name);
              events.push(...rows);
            }
          } else {
            events.push(...(await fetchEspnScoreboard(league.id, day)));
          }
        } catch (err) {
          errors.push(`${league.name}: ${err instanceof Error ? err.message : "scoreboard failed"}`);
        }
      })(),
    );
    if (["nfl", "nba", "mlb", "nhl", "wnba"].includes(league.id)) {
      jobs.push(
        (async () => {
          injuries.push(...(await fetchEspnInjuries(league.id)));
        })(),
      );
    }
  }

  await Promise.all(jobs);

  try {
    const mlb = await fetchMlbSchedule(day);
    for (const game of mlb) {
      const match = events.find((e) => e.sport === "mlb" && sameMatchup(e, game));
      if (!match) events.push(game);
      else if (!match.home.record && game.home.record) {
        match.home.record = game.home.record;
        match.away.record = game.away.record;
      }
    }
  } catch (err) {
    errors.push(`MLB Stats API: ${err instanceof Error ? err.message : "failed"}`);
  }

  try {
    const nhl = await fetchNhlScore(day);
    for (const game of nhl) {
      const match = events.find((e) => e.sport === "nhl" && sameMatchup(e, game));
      if (!match) events.push(game);
      else {
        match.home.score = game.home.score ?? match.home.score;
        match.away.score = game.away.score ?? match.away.score;
        if (game.status !== "unknown") {
          match.status = game.status;
          match.statusDetail = game.statusDetail;
        }
      }
    }
  } catch (err) {
    errors.push(`NHL API: ${err instanceof Error ? err.message : "failed"}`);
  }

  for (const sport of LEAGUES.map((l) => l.id)) {
    const extra = await fetchOddsApi(sport);
    if (extra.error && extra.error.includes("not configured")) continue;
    if (extra.error) errors.push(`Odds API ${sport}: ${extra.error}`);
    for (const row of extra.events) {
      const match = events.find(
        (e) => e.sport === sport && similarName(e.home.name, row.home) && similarName(e.away.name, row.away),
      );
      if (match) match.markets.push(...row.markets);
    }
  }

  events.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { events, injuries, errors };
}

function similarName(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return norm(a).includes(norm(b).slice(0, 6)) || norm(b).includes(norm(a).slice(0, 6));
}

function teamKey(name: string): string {
  const parts = name.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim().split(/\s+/);
  return parts[parts.length - 1] || name.toLowerCase();
}

function sameMatchup(a: SportEvent, b: SportEvent): boolean {
  return (
    (teamKey(a.home.name) === teamKey(b.home.name) && teamKey(a.away.name) === teamKey(b.away.name)) ||
    similarName(a.name, b.name)
  );
}
