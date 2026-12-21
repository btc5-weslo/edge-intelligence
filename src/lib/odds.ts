export type OddsFormat = "american" | "decimal" | "fractional";

export function assertAmerican(odds: number): void {
  if (!Number.isFinite(odds) || odds === 0 || (odds > -100 && odds < 100)) {
    throw new Error(`Invalid American odds: ${odds}`);
  }
}

export function americanToDecimal(odds: number): number {
  assertAmerican(odds);
  return odds > 0 ? 1 + odds / 100 : 1 + 100 / Math.abs(odds);
}

export function decimalToAmerican(decimal: number): number {
  if (!Number.isFinite(decimal) || decimal <= 1) {
    throw new Error(`Invalid decimal odds: ${decimal}`);
  }
  return decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1);
}

export function americanToFractional(odds: number): { num: number; den: number } {
  const decimal = americanToDecimal(odds);
  return decimalToFractional(decimal);
}

export function decimalToFractional(decimal: number): { num: number; den: number } {
  if (!Number.isFinite(decimal) || decimal <= 1) {
    throw new Error(`Invalid decimal odds: ${decimal}`);
  }
  const raw = decimal - 1;
  const den = 1000;
  const num = Math.round(raw * den);
  const g = gcd(num, den);
  return { num: num / g, den: den / g };
}

export function fractionalToDecimal(num: number, den: number): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0 || num <= 0) {
    throw new Error(`Invalid fractional odds: ${num}/${den}`);
  }
  return 1 + num / den;
}

export function impliedProbability(odds: number, format: OddsFormat = "american"): number {
  if (format === "american") {
    assertAmerican(odds);
    return odds > 0 ? 100 / (odds + 100) : Math.abs(odds) / (Math.abs(odds) + 100);
  }
  if (format === "decimal") {
    if (!Number.isFinite(odds) || odds <= 1) throw new Error(`Invalid decimal odds: ${odds}`);
    return 1 / odds;
  }
  throw new Error("Use fractionalToDecimal before impliedProbability for fractional odds");
}

export function probabilityToAmerican(p: number): number {
  if (!(p > 0 && p < 1)) throw new Error(`Probability must be in (0,1): ${p}`);
  return decimalToAmerican(1 / p);
}

export function noVigTwoWay(oddsA: number, oddsB: number): { a: number; b: number; overround: number } {
  const ia = impliedProbability(oddsA);
  const ib = impliedProbability(oddsB);
  const sum = ia + ib;
  return { a: ia / sum, b: ib / sum, overround: sum - 1 };
}

export function noVigMulti(odds: number[]): { probs: number[]; overround: number } {
  if (odds.length < 2) throw new Error("Need at least two prices to remove vig");
  const implied = odds.map((o) => impliedProbability(o));
  const sum = implied.reduce((s, p) => s + p, 0);
  return { probs: implied.map((p) => p / sum), overround: sum - 1 };
}

export function expectedValue(probability: number, americanOdds: number, stake = 1): {
  ev: number;
  evPct: number;
  profitIfWin: number;
} {
  if (!(probability >= 0 && probability <= 1)) {
    throw new Error(`Probability must be in [0,1]: ${probability}`);
  }
  const decimal = americanToDecimal(americanOdds);
  const profitIfWin = stake * (decimal - 1);
  const ev = probability * profitIfWin - (1 - probability) * stake;
  return { ev, evPct: (ev / stake) * 100, profitIfWin };
}

export function payout(stake: number, americanOdds: number): { profit: number; totalReturn: number } {
  const decimal = americanToDecimal(americanOdds);
  const totalReturn = stake * decimal;
  return { profit: totalReturn - stake, totalReturn };
}

export function parlayDecimal(americanOdds: number[]): number {
  if (!americanOdds.length) throw new Error("Parlay needs at least one leg");
  return americanOdds.reduce((acc, o) => acc * americanToDecimal(o), 1);
}

export function parlayAmerican(americanOdds: number[]): number {
  return decimalToAmerican(parlayDecimal(americanOdds));
}

export function holdPercent(odds: number[]): number {
  const implied = odds.map((o) => impliedProbability(o));
  return (implied.reduce((s, p) => s + p, 0) - 1) * 100;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}
