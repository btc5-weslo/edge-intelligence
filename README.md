# EDGE INTELLIGENCE

SEE THE EDGE. UNDERSTAND THE NUMBERS. MAKE SMARTER DECISIONS.

Institutional sports analytics terminal with live public data, quantitative pricing tools, and an append-only prediction ledger.

## Run

```bash
npm install
npm test
npm run dev
```

Open http://localhost:3000

## Live data (no key)

- ESPN public scoreboards for NFL, NBA, MLB, NHL, NCAAF, NCAAB, WNBA, soccer, UFC/MMA, tennis, golf, NASCAR, and Formula 1
- Boxing stays UNVERIFIED when the public ESPN boxing feed is unavailable
- Official MLB Stats API
- Official NHL API
- Open-Meteo venue weather, with National Weather Service fallback for US venues

## Optional keys

- `ODDS_API_KEY` — The Odds API, for multi-book line shopping
- `OPENAI_API_KEY` — unused by default; the research assistant works from live data without it

Without an odds key the app still uses ESPN-posted sportsbook prices when present. It never invents odds or picks.

## Honesty rules

- Missing prices produce empty states or `NO BET`
- Model probability is labeled separately from market probability
- Historical recommendations are append-only
