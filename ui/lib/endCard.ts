// The end card (components/EndCard.tsx): what the Sing page shows when you've sung a learned song to its end and
// the music app moved on. The engine decides when, pauses the next song and sends the card (src-tauri/src/endcard.rs,
// the "end_card" event); here are its shape and the small decisions the window makes about it.
import type { LibrarySong, Take, TakeSummary, Track } from "./session";
import { counts } from "./counts";

/** Why a learned song is suggested (endcard.rs `pick`): "practise" (your lowest recent score: `score`), "while" (not
 *  sung for `days`), "never" (learned, not sung yet), "favourite". */
export type Suggestion = { track: Track; reason: "practise" | "while" | "never" | "favourite"; score?: number | null; days?: number | null };

/** `version`: the take just sung (its entry in the session's takes says the same). `track`: its song. `next`: the
 *  song the music app moved on to, whether it's learned here, and whether OnKey paused it at its start (false: it
 *  plays on, in an app OnKey doesn't control); null when the app stopped at the song's end. `suggestions`: null
 *  until the engine has read your library and History (a moment). */
export type EndCard = { version: number; track: Track;
                        next: null | { track: Track; learned: boolean; paused: boolean };
                        /** a take finished while paused: no next song is known, and the music app's next one (in
                         *  `app`) is offered unseen; null: no such offer */
                        skip: null | { app: string };
                        /** a take you finished that the song from your speakers drowned out: the singing check
                         *  counted next to none of it, so the card has no score and says why (endcard.rs
                         *  `finished_shows`) */
                        drowned: boolean;
                        suggestions: Suggestion[] | null };

/** "Not sung for 2 weeks": days under two weeks, then whole weeks, then (from two months) whole months. */
export function sinceSung(days: number): { unit: "days" | "weeks" | "months"; n: number } {
  const d = Math.max(1, Math.round(days));
  if (d < 14) return { unit: "days", n: d };
  if (d < 60) return { unit: "weeks", n: Math.floor(d / 7) };
  return { unit: "months", n: Math.floor(d / 30) };
}

/** The card's score: the take just sung, as the session's takes have it. "scoring" (with the live score, if any)
 *  until it's scored; "done" with the score and the take's page; "none" when it wasn't kept (too little singing
 *  heard after all: such takes aren't listed). */
export function cardScore(takes: Take[], version: number): { state: "scoring"; live: number | null } | { state: "done"; score: number | null; report: string | null; doubt: NonNullable<Take["doubt"]> | null } | { state: "none" } {
  const tk = takes.find(t => t.version === version);
  if (!tk) return { state: "none" };
  if (tk.status === "scoring" || tk.status === "learning") return { state: "scoring", live: tk.live ?? null };
  // (kept as "Maybe not you": the card says so and why, and how it stands on the song waits for "It was me")
  if (tk.status === "done") return { state: "done", score: tk.score, report: tk.report, doubt: tk.doubt ?? null };
  return { state: "none" };
}

/** A card as the engine sent it, or null (taken down, or not a card). */
export function readCard(card: unknown): EndCard | null {
  const c = card as Partial<EndCard> | null | undefined;
  if (!c || typeof c.version !== "number" || !c.track?.id) return null;
  return { version: c.version, track: c.track, next: c.next?.track?.id ? { track: c.next.track, learned: !!c.next.learned, paused: !!c.next.paused } : null,
           skip: !c.next?.track?.id && typeof c.skip?.app === "string" ? { app: c.skip.app } : null,
           drowned: c.drowned === true,
           suggestions: Array.isArray(c.suggestions) ? c.suggestions.filter(s => s?.track?.id).slice(0, 3) : null };
}

/** A take as History lists it: the parts the card reads. */
export type Sung = Pick<TakeSummary, "id" | "track" | "recorded" | "score" | "coverage" | "level" | "doubt">;

/** How the take just sung stands among your earlier takes of the song, as History counts them (sung takes that
 *  aren't in doubt: lib/counts.ts; like with like: those at this take's level). `kind`: "first" (no earlier score on it), "best" (above every earlier one),
 *  "under" (your best or below it). `best` and `last`: the earlier takes' best and latest score. `scores`: the last
 *  dozen, oldest first, ending with this one. Null without a score. `history`: History's takes, with or without the
 *  take itself (`takeId`: its id, when it has one). Null too for a take in doubt (`doubted`, or as History has it):
 *  it isn't one of your scores on the song until you say it was you. */
export function songStanding(history: Sung[], trackId: string, takeId: string | null, score: number | null, doubted = false):
    null | { kind: "first" | "best" | "under"; best: number | null; last: number | null; scores: number[] } {
  if (score == null || doubted || (takeId != null && !!history.find(t => t.id === takeId)?.doubt)) return null;
  const level = (l: Sung["level"]) => (l === "steady" || l === "pro" ? l : "relaxed");
  const of = history.filter(t => t.track.id === trackId && counts(t)).sort((a, b) => a.recorded.localeCompare(b.recorded));
  const own = takeId == null ? undefined : of.find(t => t.id === takeId);
  const earlier = of.filter(t => t !== own);
  const at = level((own ?? earlier[earlier.length - 1])?.level);
  const before = earlier.filter(t => level(t.level) === at).map(t => t.score);
  if (!before.length) return { kind: "first", best: null, last: null, scores: [score] };
  const best = Math.max(...before);
  return { kind: score > best ? "best" : "under", best, last: before[before.length - 1], scores: [...before, score].slice(-12) };
}

/** The share of a
 *  song sung from which its score says how you sing it (endcard.rs `PRACTISE_COVERAGE`), the lowest such score
 *  (`PRACTISE_FROM`), "recently" (`RECENT_DAYS`) and "a while" (`WHILE_DAYS`). */
const PRACTISE_COVERAGE = 0.5, PRACTISE_FROM = 20, RECENT_DAYS = 30, WHILE_DAYS = 7;

/** A date's day number from a local time as takes are dated ("2026-10-13T09:15:00"); null if it isn't one. */
function dayNumber(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000) : null;
}

/** Why the learned song up next is worth singing, in the library picks' terms and order (endcard.rs `pick`, for one
 *  song): your last score on it when you sang it properly in the last month (any score: it isn't picked for being
 *  low), else how long since you sang it (a week or more), else never sung, else a favourite. Null: none of these
 *  (sung a little, lately). `now`: local time as takes are dated. */
export function nextReason(history: Sung[], library: Pick<LibrarySong, "track" | "favorite">[], track: Track, now: string): Suggestion | null {
  const today = dayNumber(now);
  const since = (at: string | undefined) => { const d = at == null ? null : dayNumber(at); return today == null || d == null ? null : Math.max(0, today - d); };
  const sung = history.filter(t => t.track.id === track.id && counts(t)).sort((a, b) => b.recorded.localeCompare(a.recorded));
  const scored = sung.find(t => t.coverage >= PRACTISE_COVERAGE);
  const scoredAgo = since(scored?.recorded), ago = since(sung[0]?.recorded);
  if (scored && scoredAgo != null && scoredAgo <= RECENT_DAYS && scored.score >= PRACTISE_FROM) return { track, reason: "practise", score: scored.score };
  if (ago != null && ago >= WHILE_DAYS) return { track, reason: "while", days: ago };
  if (!sung.length) return { track, reason: "never" };
  if (library.some(l => l.track.id === track.id && l.favorite)) return { track, reason: "favourite" };
  return null;
}

/** Now, as takes are dated: local time, "2026-10-13T09:15:00". */
export function localNow(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
