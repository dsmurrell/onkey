// The Library's "Learning now" strip: which songs are being learned (they show as tiles in the strip, not as cards
// in the grid), and how many tiles show before "+N more" (one row of the grid's columns). Pure (no React, no engine), so
// lib/learningStrip.test.mjs can check it with `npm test`.
import type { LearnJob, SongState, Take, Track } from "./session";
import { firstPlayGoing } from "./learnState";

/** Tiles shown before the rest fold into "+N more", where the grid is one column wide (a narrow window). */
export const STRIP_ROWS = 3;

/** How many columns the Library's grid has in a window this wide (CSS px): the breakpoints of its GRID classes
 *  (app/library/page.tsx: sm 2, lg 3, 1400 px 4). The strip's tiles sit on the same columns. */
export const gridColumns = (width: number) => width >= 1400 ? 4 : width >= 1024 ? 3 : width >= 640 ? 2 : 1;

/** How many tiles show before "+N more": one row of the grid (its columns), or STRIP_ROWS where it's one column. */
export const stripMax = (columns: number) => columns > 1 ? columns : STRIP_ROWS;

/** The songs being learned or waiting to be, newest activity first: the one learning as it plays, then those whose
 *  learner is running or waiting (the latest first), then any whose take is still being learned. Each song once. */
export function learningNow(song: Pick<SongState, "mode" | "track" | "learnTakes"> | null, takes: Take[], jobs: LearnJob[]): Track[] {
  const m = new Map<string, Track>();
  if (song && firstPlayGoing(song, takes, song.track)) m.set(song.track.id, song.track);
  for (const j of [...jobs].reverse()) if (!m.has(j.track_id))
    m.set(j.track_id, { id: j.track_id, name: j.name, artist: j.artist, album: "", duration: 0 });
  for (const tk of [...takes].reverse()) if (tk.status === "learning" && tk.track_id && !m.has(tk.track_id))
    m.set(tk.track_id, { id: tk.track_id, name: tk.name, artist: tk.artist, album: "", duration: 0 });
  return [...m.values()];
}

/** The library split in two: `strip`, the songs being learned (in `learning`'s order, each as the library has it
 *  when it's there already, a song partly learned or being learned again, else as `fresh` makes it), and `grid`,
 *  every other song in the library's own order. A song is never in both; whatever the grid's sort, filters or
 *  search do later, the strip doesn't change. */
export function splitLearning<S extends { track: { id: string } }, T extends { id: string }>(
  songs: S[], learning: T[], fresh: (track: T) => S,
): { strip: S[]; grid: S[] } {
  const byId = new Map(songs.map(s => [s.track.id, s]));
  const ids = new Set(learning.map(l => l.id));
  return { strip: learning.map(l => byId.get(l.id) ?? fresh(l)), grid: songs.filter(s => !ids.has(s.track.id)) };
}

/** The tiles the strip shows: all of them once expanded or when there are at most `max`, else the first `max`
 *  with the rest counted in `more` ("+2 more"). */
export function stripRows<S>(strip: S[], expanded: boolean, max = STRIP_ROWS): { rows: S[]; more: number } {
  if (expanded || strip.length <= max) return { rows: strip, more: 0 };
  return { rows: strip.slice(0, max), more: strip.length - max };
}
