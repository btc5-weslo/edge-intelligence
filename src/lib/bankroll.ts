import { americanToDecimal } from "./odds";

export function flatStake(bankroll: number, unitPct: number): number {
  if (bankroll <= 0 || unitPct <= 0) throw new Error("Bankroll and unit percent must be positive");
  return bankroll * (unitPct / 100);
}

export function kellyFraction(probability: number, americanOdds: number): number {
  if (!(probability > 0 && probability < 1)) throw new Error("Kelly requires probability in (0,1)");
  const b = americanToDecimal(americanOdds) - 1;
  const q = 1 - probability;
  const f = (b * probability - q) / b;
  return f;
}

export function fractionalKelly(
  probability: number,
  americanOdds: number,
  fraction = 0.25,
  cap = 0.02,
): { full: number; fractional: number; recommended: number; warning: string } {
  const full = kellyFraction(probability, americanOdds);
  const fractional = Math.max(0, full * fraction);
  const recommended = Math.min(cap, fractional);
  return {
    full,
    fractional,
    recommended,
    warning:
      "Kelly is extremely sensitive to probability error. Default staking is quarter-Kelly with a hard cap. Never increase stakes to recover losses.",
  };
}

export function roi(profit: number, stakes: number): number | null {
  if (stakes <= 0) return null;
  return profit / stakes;
}

export function simulateLosingStreak(pWin: number, trials: number, length: number, rng = Math.random): number {
  let hits = 0;
  for (let t = 0; t < trials; t++) {
    let streak = 0;
    let max = 0;
    for (let i = 0; i < length; i++) {
      if (rng() >= pWin) {
        streak++;
        max = Math.max(max, streak);
      } else streak = 0;
    }
    if (max >= length) hits++;
  }
  return hits / trials;
}

export function riskOfRuin(opts: {
  bankrollUnits: number;
  unit: number;
  pWin: number;
  americanOdds: number;
  bets: number;
  trials?: number;
  ruinAt?: number;
  rng?: () => number;
}): { ruinRate: number; median: number; p10: number; p90: number } {
  const trials = opts.trials ?? 1500;
  const rng = opts.rng ?? Math.random;
  const ruinAt = opts.ruinAt ?? 0;
  const decimal = americanToDecimal(opts.americanOdds);
  const endings: number[] = [];
  let ruined = 0;
  for (let t = 0; t < trials; t++) {
    let bank = opts.bankrollUnits;
    for (let i = 0; i < opts.bets; i++) {
      if (bank <= ruinAt) break;
      bank -= opts.unit;
      if (rng() < opts.pWin) bank += opts.unit * decimal;
    }
    if (bank <= ruinAt) ruined++;
    endings.push(bank);
  }
  endings.sort((a, b) => a - b);
  const pct = (p: number) => endings[Math.min(endings.length - 1, Math.floor(p * (endings.length - 1)))];
  return { ruinRate: ruined / trials, median: pct(0.5), p10: pct(0.1), p90: pct(0.9) };
}

export function varianceSimulation(opts: {
  start: number;
  stake: number;
  pWin: number;
  americanOdds: number;
  bets: number;
  rng?: () => number;
}): number[] {
  const rng = opts.rng ?? Math.random;
  const decimal = americanToDecimal(opts.americanOdds);
  const path = [opts.start];
  let bank = opts.start;
  for (let i = 0; i < opts.bets; i++) {
    bank -= opts.stake;
    if (rng() < opts.pWin) bank += opts.stake * decimal;
    path.push(bank);
  }
  return path;
}
