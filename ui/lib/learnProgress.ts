// A learning song's one progress bar: its first play fills the first part (with the song's own progress), the
// learning after the play fills the rest (with the engine's fraction of that work), and it never goes backwards.
// Pure (no React, no engine), so lib/learnProgress.test.mjs can check it with `npm test`.

/** How much of the bar the first play fills, in percent; the learning after it fills the rest. */
export const PLAY_SHARE = 60;

type Job = { stage: string; fraction: number | null };

const clamp01 = (x: number) => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;

/** How far along the song a play is (0..1): `position` and `duration` in seconds. 0 when the length isn't known
 *  (YouTube can say so) or the place isn't yet. */
export const playFraction = (position: number, duration: number) => duration > 0 ? clamp01(position / duration) : 0;

/** How far a song's learning is, as a whole percentage of the one bar: 0..PLAY_SHARE while its first play plays
 *  (`play`: how far along the song it is, 0..1; null when not known here, and then there's no percentage),
 *  PLAY_SHARE..100 once the play has ended (the engine's fraction of the work after the play). Null when there's
 *  nothing to show: a learn the engine gives no fraction for that isn't playing. */
export function learnProgress(job: Job, play: number | null = null): number | null {
  if (job.fraction != null) return Math.floor(PLAY_SHARE + (100 - PLAY_SHARE) * clamp01(job.fraction));
  if (job.stage === "playing" && play != null) return Math.floor(PLAY_SHARE * clamp01(play));
  return null;
}

/** Whether the percentage is said as a number: not while the song waits to be learned behind another (a number
 *  standing still for minutes read as stuck); its bar stays where it was. */
export const saysPct = (job: Job) => job.stage !== "queued";

/** What a learning song is doing, for the small icon beside it: "hearing" while its first play is heard (the meter's
 *  bars), "working" while the learner works on it after the play (a turning cog; a stage this doesn't know is work
 *  too), null while it only waits (its turn, another song's learning, your singing): nothing moves then. */
export type LearnActivity = "hearing" | "working" | null;
const WAITS = new Set(["waiting", "queued", "paused"]);
export const learnActivity = (stage: string): LearnActivity => stage === "playing" ? "hearing" : WAITS.has(stage) ? null : "working";

/** What a bar showed last, to hold it there: the song, and the percentage. */
export type Held = { id: string; stage: string; pct: number | null };

/** The percentage to show now, never less than what the bar showed before for the same song (the place in the song
 *  can step back: a seek, a correction; a learn can briefly have nothing to say between the play and the learning).
 *  A new first play of the song (it was past its play and is "playing" again: learned afresh) starts from 0. */
export function holdProgress(prev: Held | null, id: string, stage: string, pct: number | null): number | null {
  if (!prev || prev.id !== id || prev.pct == null) return pct;
  if (stage === "playing" && prev.stage !== "playing") return pct;
  return pct == null ? prev.pct : Math.max(prev.pct, pct);
}
