import { fetchJson } from "./http";
import { loadSlate, oddsApiKey } from "./providers";
import { LEAGUES } from "./sports";

export async function buildPropsBoard() {
  const slate = await loadSlate();
  const key = oddsApiKey();
  const events = slate.events.filter((e) => ["nfl", "nba", "mlb", "nhl", "wnba", "ncaaf", "ncaab"].includes(e.sport));
  const props: Array<{
    eventId: string;
    sport: string;
    matchup: string;
    player: string;
    market: string;
    line: number | null;
    odds: number | null;
    sportsbook: string | null;
    status: string;
    updatedAt: string;
  }> = [];

  if (key) {
    for (const league of LEAGUES.filter((l) => l.oddsKey && ["nfl", "nba", "mlb", "nhl"].includes(l.id))) {
      try {
        const url = `https://api.the-odds-api.com/v4/sports/${league.oddsKey}/events?apiKey=${encodeURIComponent(key)}`;
        const { data: listed } = await fetchJson<{ id: string; home_team: string; away_team: string }[]>(url, { ttlMs: 60_000 });
        for (const event of listed.slice(0, 4)) {
          const propUrl = `https://api.the-odds-api.com/v4/sports/${league.oddsKey}/events/${event.id}/odds?apiKey=${encodeURIComponent(key)}&regions=us&markets=player_points,player_pass_yds,player_rush_yds,batter_hits,pitcher_strikeouts&oddsFormat=american`;
          const { data: payload } = await fetchJson<{
            bookmakers?: { title: string; markets: { key: string; outcomes: { name: string; description?: string; price: number; point?: number }[] }[] }[];
          }>(propUrl, { ttlMs: 60_000 });
          for (const book of payload.bookmakers || []) {
            for (const market of book.markets || []) {
              for (const outcome of market.outcomes || []) {
                props.push({
                  eventId: event.id,
                  sport: league.id,
                  matchup: `${event.away_team} at ${event.home_team}`,
                  player: outcome.description || outcome.name,
                  market: market.key,
                  line: outcome.point ?? null,
                  odds: outcome.price,
                  sportsbook: book.title,
                  status: "verified",
                  updatedAt: new Date().toISOString(),
                });
              }
            }
          }
        }
      } catch {
        // Keep going; missing books stay UNVERIFIED.
      }
    }
  }

  return {
    oddsApiConfigured: Boolean(key),
    events: events.map((e) => ({
      id: e.id,
      sport: e.sport,
      matchup: e.name,
      startTime: e.startTime,
      status: e.statusDetail,
      source: e.provenance.provider,
      updatedAt: e.provenance.retrievedAt,
    })),
    props,
    emptyReason: props.length
      ? null
      : key
        ? "The Odds API returned no verified player-prop prices for the current slate."
        : "Player prop lines are UNVERIFIED until ODDS_API_KEY is configured. Games below are real; no prop prices are invented.",
  };
}
