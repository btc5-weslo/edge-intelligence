export interface PlaybookArticle {
  id: string;
  section: string;
  title: string;
  body: string[];
}

export const PLAYBOOK: PlaybookArticle[] = [
  {
    id: "odds-american",
    section: "Understanding odds",
    title: "American, decimal, and fractional odds",
    body: [
      "American odds describe profit relative to a 100-unit stake. +150 wins 150 on a 100 stake. -200 requires 200 to win 100.",
      "Decimal odds are total return per unit staked, including stake. +150 equals 2.50 decimal.",
      "Fractional odds are profit over stake. 3/2 is the same price as +150.",
      "Implied probability for positive American odds is 100 / (odds + 100). For negative odds it is |odds| / (|odds| + 100). For decimal odds it is 1 / decimal.",
    ],
  },
  {
    id: "no-vig",
    section: "Understanding odds",
    title: "No-vig probability and bookmaker margin",
    body: [
      "Raw implied probabilities on a two-way market usually sum to more than 100%. That excess is the overround, or vig.",
      "No-vig probability divides each implied probability by the sum of implied probabilities.",
      "A fair coin-flip priced -110 / -110 implies about 52.4% per side and a market of about 104.8%.",
    ],
  },
  {
    id: "ev",
    section: "Understanding odds",
    title: "Expected value",
    body: [
      "For a binary wager, EV = (probability of winning × net profit) − (probability of losing × stake).",
      "EV% expresses that result as a percentage of stake. Positive EV is not a guarantee of profit on the next bet.",
      "Price matters. A 70% favorite can still be a negative-EV wager if the odds are too short.",
    ],
  },
  {
    id: "markets",
    section: "Betting markets",
    title: "Core market types",
    body: [
      "Moneyline is a bet on the winner. Spread markets add a handicap. Totals bet on combined scoring.",
      "Team totals, player props, alternate lines, futures, teasers, and round robins each change variance and pricing.",
      "Asian handicaps can split stakes across two lines. Same-game parlays are correlated and cannot be priced as independent legs.",
      "Live markets move quickly; stale prices are not usable for current recommendations.",
    ],
  },
  {
    id: "stats",
    section: "Statistical edges",
    title: "Sample size, variance, and matchups",
    body: [
      "Averages hide role changes, opponent quality, and playing time. Small samples produce noisy rates.",
      "Head-to-head records often ignore roster turnover and current form.",
      "Compare model probability with no-vig market probability. An edge is a price discrepancy, not a feeling of confidence.",
      "Injuries matter when they change expected playing time or unit quality, not merely because a name appears on a report.",
    ],
  },
  {
    id: "pro",
    section: "Professional concepts",
    title: "CLV, shopping, Kelly, and correlation",
    body: [
      "Closing-line value compares the price you took with the later market. It is a process metric, not proof of skill on a tiny sample.",
      "Line shopping is taking the best verified price for the same selection. Small price differences compound.",
      "Kelly staking uses estimated edge and odds. Estimation error makes full Kelly dangerous; fractional Kelly is the default here.",
      "Steam moves and reverse line movement are observations. They are not proof that professional bettors took a side unless a source is attributable.",
    ],
  },
  {
    id: "nfl",
    section: "Sport cheat sheets",
    title: "NFL",
    body: [
      "Useful indicators: efficiency, success rate, turnovers, quarterback play, offensive line health, rest, and weather.",
      "Overrated in isolation: raw yardage, recent ATS streaks, and unadjusted head-to-head results.",
      "Wind and precipitation matter more for totals and kicking than for every moneyline.",
    ],
  },
  {
    id: "nba",
    section: "Sport cheat sheets",
    title: "NBA",
    body: [
      "Start with pace, offensive/defensive rating, and minutes. Player props require a minutes projection before a counting-stat projection.",
      "Back-to-backs, travel, and rotation changes can dominate recent averages.",
    ],
  },
  {
    id: "mlb",
    section: "Sport cheat sheets",
    title: "MLB",
    body: [
      "Starting pitcher quality, bullpen fatigue, platoon splits, park, and weather drive most pregame markets.",
      "Confirm lineups when possible. A late scratch can invalidate a pitcher or batter prop.",
    ],
  },
  {
    id: "nhl",
    section: "Sport cheat sheets",
    title: "NHL",
    body: [
      "Shot volume, expected goals, special teams, and confirmed goaltending matter more than recent win streaks.",
      "Puck-line prices are sensitive to empty-net and one-goal variance.",
    ],
  },
  {
    id: "soccer",
    section: "Sport cheat sheets",
    title: "Soccer",
    body: [
      "Use score-distribution models and keep draw probability explicit.",
      "Home advantage, rest, squad rotation, and finishing variance all matter. Basketball pace models do not transfer.",
    ],
  },
  {
    id: "ufc",
    section: "Sport cheat sheets",
    title: "UFC / MMA",
    body: [
      "Style matchups, striking and grappling rates, cardio, and durability matter more than a win streak.",
      "If verified rate stats are missing, the honest model output is restricted or NO BET.",
    ],
  },
  {
    id: "tennis",
    section: "Sport cheat sheets",
    title: "Tennis",
    body: [
      "Surface, serve/return rates, hold/break percentages, and workload are the core inputs.",
      "Head-to-head samples are often too small to dominate a price.",
    ],
  },
  {
    id: "mistakes",
    section: "Betting mistakes",
    title: "Common process failures",
    body: [
      "Chasing losses, betting fandom, ignoring price, and increasing stakes after a downswing are bankroll errors.",
      "Betting every day without a demonstrated edge is not discipline.",
      "Confidence is not probability. A strongly worded opinion can still be a bad price.",
    ],
  },
  {
    id: "nfl-spreads",
    section: "Market cheat sheets",
    title: "NFL spreads",
    body: ["Key numbers 3 and 7 matter. A half-point around those numbers changes cover probability more than a half-point in the teens."],
  },
  {
    id: "nba-props",
    section: "Market cheat sheets",
    title: "NBA player props",
    body: ["Project minutes first. Then adjust usage, opponent scheme, and foul risk. Recent averages without role context are incomplete."],
  },
  {
    id: "mlb-ml",
    section: "Market cheat sheets",
    title: "MLB moneylines",
    body: ["Starting pitcher mismatch, bullpen rest, and park/weather can outweigh season win percentage."],
  },
  {
    id: "soccer-ml",
    section: "Market cheat sheets",
    title: "Soccer match winners",
    body: ["Always price the draw. A two-way no-vig conversion is the wrong tool for a three-way match market."],
  },
];

export const GLOSSARY: { term: string; def: string }[] = [
  { term: "CLV", def: "Closing-line value: the difference between the price taken and the later market price." },
  { term: "EV", def: "Expected value of a wager given a probability estimate and the actual price." },
  { term: "Hold / vig", def: "Bookmaker margin embedded in posted odds." },
  { term: "No-vig", def: "Market probability after removing overround." },
  { term: "Kelly", def: "Stake fraction based on edge and odds; highly sensitive to probability error." },
  { term: "Push", def: "A result that refunds the stake, common on whole-number spreads and totals." },
  { term: "Steam", def: "A rapid, broad market move. Observation only unless a source is attributable." },
  { term: "Unit", def: "A standardized stake, often 1% of bankroll." },
];
