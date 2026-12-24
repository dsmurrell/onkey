// The seasonal look: a little snow and a gold star through December (components/Snow.tsx, components/Seasonal.tsx).
// It turns itself on and off by the date on this computer's own clock, so no release is needed to take it down
// and it comes back next year. Settings has a switch for it while it's the season ("Seasonal look", on until
// turned off; kept in this window's storage like the other look choices, e.g. the dancer).
// Its colours are snow and candle gold only: red and green already mean off and on the note here.

/** The season: from `from` to `to`, both days included, by local date ([month 1-12, day]). It may run over New Year. */
export const SEASON = { from: [12, 1], to: [1, 1] } as const;

/** Is this local date in the season? */
export function inSeason(now: Date, season: { from: readonly [number, number]; to: readonly [number, number] } = SEASON): boolean {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  const from = season.from[0] * 100 + season.from[1], to = season.to[0] * 100 + season.to[1];
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

/** Development: the season forced on or off whatever the date ("on" | "off"), to see it or screenshot it. */
export type SeasonForce = "on" | "off" | null;

/** Is it the season, as far as the window goes: the date, unless forced. (The Settings switch shows only then.) */
export function seasonNow(now: Date, force: SeasonForce = null): boolean {
  return force === "on" ? true : force === "off" ? false : inSeason(now);
}

/** Show the seasonal look? In season (or forced on), and not switched off in Settings (`wanted`: on by default). */
export function seasonalLook(now: Date, wanted: boolean, force: SeasonForce = null): boolean {
  return wanted && seasonNow(now, force);
}

export const SEASONAL_KEY = "onkey.seasonalLook";      // "0": switched off in Settings
export const FORCE_KEY = "onkey.season";               // development: "on" | "off"

/** The Settings choice (on unless turned off; on without storage). */
export function seasonalWanted(): boolean {
  try { return localStorage.getItem(SEASONAL_KEY) !== "0"; } catch { return true; }
}

/** Development: `?season=on|off` on the page's address, else localStorage "onkey.season" (set it in the Web
 *  Inspector of a development build; remove it to follow the date again). */
export function seasonForce(): SeasonForce {
  const read = (v: string | null): SeasonForce => (v === "on" || v === "off" ? v : null);
  try {
    return read(new URLSearchParams(location.search).get("season")) ?? read(localStorage.getItem(FORCE_KEY));
  } catch { return null; }
}

// ------------------------------------------------------------------ the snow (components/Snow.tsx draws it)

/** A snowflake: where it is (px), its radius, how fast it falls (px/s), how it sways and how bright it is. */
export type Flake = { x: number; y: number; r: number; fall: number; sway: number; phase: number; alpha: number };

/** How many flakes for an area: about one per 16,000 px², between 12 and 60. */
export function flakeCount(w: number, h: number): number {
  return Math.max(12, Math.min(60, Math.round((w * h) / 16_000)));
}

/** A new flake somewhere across the width; `top`: just above the frame (one coming in), else anywhere down it (the
 *  first frame is already snowing). Near flakes are bigger, faster and brighter; most are far. `rnd`: 0 to 1. */
export function newFlake(w: number, h: number, top: boolean, rnd: () => number = Math.random): Flake {
  const near = rnd() ** 2.2;
  const r = 0.7 + near * 1.7;
  return { x: rnd() * w, y: top ? -4 - rnd() * 20 : rnd() * h, r, fall: 14 + near * 30 + rnd() * 6,
           sway: 6 + rnd() * 14, phase: rnd() * Math.PI * 2, alpha: 0.2 + near * 0.4 };
}

/** Move the flakes on by `dt` seconds. One that leaves the bottom comes back at the top while it still snows
 *  (`snowing`); after that it's dropped, so the sky clears by itself. Returns the flakes still in the air. */
export function stepFlakes(flakes: Flake[], dt: number, w: number, h: number, snowing: boolean, rnd: () => number = Math.random): Flake[] {
  const out: Flake[] = [];
  for (const f of flakes) {
    f.y += f.fall * dt;
    f.phase += dt * 0.6;
    if (f.y - f.r <= h) out.push(f);
    else if (snowing) out.push(newFlake(w, h, true, rnd));
  }
  return out;
}

/** Where a flake is drawn across: its column, swaying. */
export const flakeX = (f: Flake) => f.x + Math.sin(f.phase) * f.sway;
