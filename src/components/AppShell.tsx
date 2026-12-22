"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const PRIMARY = [
  ["/", "Dashboard"],
  ["/games", "Today's Games"],
  ["/picks", "Elite Picks"],
  ["/parlay", "Parlay Builder"],
  ["/props", "Player Props"],
  ["/season-predictions", "Season Predictions"],
  ["/markets", "Live Odds"],
  ["/sports", "Statistical Analysis"],
  ["/ledger", "Performance Tracker"],
  ["/bankroll", "Betting History"],
] as const;

const SECONDARY = [
  ["/tools", "Tools / Calculators"],
  ["/playbook", "Playbook"],
  ["/research", "Research"],
  ["/alerts", "Alerts"],
  ["/settings", "Settings"],
] as const;

function NavLinks({
  items,
  path,
  onClick,
  compact,
}: {
  items: readonly (readonly [string, string])[];
  path: string;
  onClick?: () => void;
  compact?: boolean;
}) {
  return (
    <>
      {items.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          onClick={onClick}
          className={`rounded-lg px-2.5 py-1.5 ${compact ? "text-xs" : "text-sm"} ${path === href ? "bg-[#1a2430] text-[#3dff9a]" : "text-[#c5d0e0] hover:bg-[#121821]"}`}
        >
          {label}
        </Link>
      ))}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[#243041] bg-[#07090c]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex flex-col">
            <span className="text-sm font-semibold tracking-[0.22em] text-[#3dff9a]">EDGE INTELLIGENCE</span>
            <span className="text-[11px] tracking-wide text-[#93a0b5]">SEE THE EDGE. UNDERSTAND THE NUMBERS. MAKE SMARTER DECISIONS.</span>
          </Link>
          <button className="ghost md:hidden" onClick={() => setOpen((v) => !v)}>
            Menu
          </button>
          <nav className="hidden max-w-[980px] flex-wrap items-center justify-end gap-1 md:flex">
            <NavLinks items={PRIMARY} path={path} compact />
          </nav>
        </div>
        <div className="mx-auto hidden max-w-[1440px] items-center gap-1 px-4 pb-2 md:flex">
          <span className="muted mr-2 text-[10px] tracking-[0.16em]">MORE</span>
          <NavLinks items={SECONDARY} path={path} compact />
        </div>
        {open && (
          <nav className="space-y-3 border-t border-[#243041] p-3 md:hidden">
            <div className="grid grid-cols-2 gap-1">
              <NavLinks items={PRIMARY} path={path} onClick={() => setOpen(false)} />
            </div>
            <div className="muted text-[10px] tracking-[0.16em]">MORE</div>
            <div className="grid grid-cols-2 gap-1">
              <NavLinks items={SECONDARY} path={path} onClick={() => setOpen(false)} />
            </div>
          </nav>
        )}
      </header>
      <main className="mx-auto min-w-0 max-w-[1440px] overflow-x-hidden px-4 py-5">{children}</main>
    </div>
  );
}
