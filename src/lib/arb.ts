import { americanToDecimal, impliedProbability } from "./odds";

export function twoWayArb(oddsA: number, oddsB: number, totalStake = 100) {
  const ia = impliedProbability(oddsA);
  const ib = impliedProbability(oddsB);
  const sum = ia + ib;
  if (sum >= 1) {
    return { exists: false, overround: sum - 1, stakeA: 0, stakeB: 0, profit: 0, roi: 0 };
  }
  const stakeA = (totalStake * ia) / sum;
  const stakeB = (totalStake * ib) / sum;
  const payoutA = stakeA * americanToDecimal(oddsA);
  const profit = payoutA - totalStake;
  return { exists: true, overround: sum - 1, stakeA, stakeB, profit, roi: profit / totalStake };
}

export function middleWindow(spreadA: number, spreadB: number): { exists: boolean; width: number } {
  const lo = Math.min(spreadA, spreadB);
  const hi = Math.max(spreadA, spreadB);
  const width = hi - lo;
  return { exists: width > 0, width };
}
