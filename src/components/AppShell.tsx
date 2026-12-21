"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV = [
  ["/", "Command"],
  ["/picks", "Picks"],
  ["/sports", "Sports"],
  ["/parlay", "Parlay Lab"],
  ["/markets", "Markets"],
  ["/tools", "Tools"],
  ["/bankroll", "Bankroll"],
  ["/ledger", "Ledger"],
  ["/playbook", "Playbook"],
  ["/research", "Research"],
  ["/alerts", "Alerts"],
  ["/settings", "Settings"],
];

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
          <nav className="hidden flex-wrap items-center gap-1 md:flex">
            {NAV.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className={`rounded-lg px-2.5 py-1.5 text-xs ${path === href ? "bg-[#1a2430] text-[#3dff9a]" : "text-[#c5d0e0] hover:bg-[#121821]"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        {open && (
          <nav className="grid grid-cols-2 gap-1 border-t border-[#243041] p-3 md:hidden">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg bg-[#10151c] px-3 py-2 text-sm">
                {label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto min-w-0 max-w-[1440px] overflow-x-hidden px-4 py-5">{children}</main>
    </div>
  );
}
