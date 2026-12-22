export interface CartLeg {
  id: string;
  eventId: string;
  label: string;
  american: number | null;
  probability: number | null;
  verified: boolean;
  stale: boolean;
  marketOpen: boolean;
  sport?: string;
  market?: string;
  sportsbook?: string | null;
  gradeScore?: number;
  grade?: string;
}

const KEY = "edge-parlay-legs";

export function readCart(): CartLeg[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as CartLeg[];
  } catch {
    return [];
  }
}

export function writeCart(legs: CartLeg[]) {
  localStorage.setItem(KEY, JSON.stringify(legs.slice(0, 15)));
}

export function addCartLeg(leg: CartLeg): CartLeg[] {
  const next = readCart();
  if (next.some((row) => row.id === leg.id) || next.length >= 15) return next;
  next.push(leg);
  writeCart(next);
  return next;
}
