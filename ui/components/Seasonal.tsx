"use client";
// The seasonal look (lib/season.ts: 1 December to 1 January, by this computer's date; Settings' "Seasonal look"
// turns it off): whether it shows, its switch, and its one drawn mark, a four-point star in candle gold.
// Snow and gold only: red and green mean off and on the note here, so the season never uses them.
import { useSyncExternalStore } from "react";
import { SEASONAL_KEY, seasonForce, seasonNow, seasonalLook, seasonalWanted } from "@/lib/season";

const subs = new Set<() => void>();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Whether the seasonal look shows now (false while the page is prerendered, and out of season). */
export function useSeasonal(): boolean {
  return useSyncExternalStore(sub, () => seasonalLook(new Date(), seasonalWanted(), seasonForce()), () => false);
}

/** Whether it's the season, so Settings shows the switch (whatever the switch says). */
export function useSeason(): boolean {
  return useSyncExternalStore(sub, () => seasonNow(new Date(), seasonForce()), () => false);
}

/** The Settings switch: on unless turned off. */
export function useSeasonalWanted(): boolean {
  return useSyncExternalStore(sub, seasonalWanted, () => true);
}
export function setSeasonalWanted(on: boolean) {
  try { if (on) localStorage.removeItem(SEASONAL_KEY); else localStorage.setItem(SEASONAL_KEY, "0"); } catch {}
  subs.forEach(f => f());
}

/** The season's mark: a small four-point star. Still: nothing here twinkles. */
export function Star({ size = 10, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden className={`shrink-0 text-candle ${className}`}>
      <path fill="currentColor" d="M6 0c.35 3.7 2.3 5.65 6 6-3.7.35-5.65 2.3-6 6-.35-3.7-2.3-5.65-6-6 3.7-.35 5.65-2.3 6-6Z" />
    </svg>
  );
}

/** The logo's Christmas hat (Nav.tsx): the one red thing in the seasonal look, since a hat in gold reads as a crown. */
export function Hat({ className = "" }: { className?: string }) {
  return (
    <svg width="22" height="18" viewBox="0 0 24 20" aria-hidden className={`pointer-events-none ${className}`}>
      <path fill="#d63c3c" d="M4 15C5 6 12 1 17 5c2 1.5 3.500 4 4 7-2-2-3.500-3-5-3 1 2 1.500 4 1.500 6Z" />
      <rect x="2" y="13.5" width="17" height="5" rx="2.5" fill="#fff" />
      <circle cx="21" cy="13" r="2.4" fill="#fff" />
    </svg>
  );
}
