/** The mic meter's arithmetic (components/MicMeter.tsx), apart from the drawing so it can be tested. */

/** How full the meter is, 0 to 1, for the mic's loudness in dB over the room's background (the engine's `mic`):
 *  nothing until 3 dB over (the room's own wobble), full at 24 dB (singing out; talking sits around the middle).
 *  Nothing either when the song isn't moving or the figure is old (over 0.4 s: updates stopped). */
export function meterFill(db: number | null, ageMs: number, playing: boolean): number {
  if (db == null || !playing || ageMs > 400) return 0;
  return Math.max(0, Math.min(1, (db - 3) / 21));
}

/** The same for the music (the engine's `music`: dB over the song's own level of the last few seconds, so the same
 *  at any volume): a song at its usual loudness fills 70%, a beat up to all of it, the dip between phrases (6 dB
 *  under) 40%, and nothing from 14 dB under. */
export function musicFill(db: number | null, ageMs: number, playing: boolean): number {
  if (db == null || !playing || ageMs > 400) return 0;
  return Math.max(0, Math.min(1, (db + 14) / 20));
}

/** The next shown value on the way to `target`: up fast (a syllable is there at once), down slowly (it doesn't
 *  flicker between syllables), and exactly `target` once close, so a still meter stops being redrawn. */
export function meterGlide(shown: number, target: number): number {
  const next = shown + (target - shown) * (target > shown ? 0.5 : 0.12);
  return Math.abs(target - next) < 0.004 ? target : next;
}

/** Each bar's share of the fill, middle tallest: the meter reads as a voice, not a ramp. */
export const METER_BARS = [0.5, 0.78, 1, 0.78, 0.5];

/** A bar's height, as a share of its full height: a dot at rest (0.2), full when the meter is and it's the middle
 *  bar. `shimmer` (-1 to 1) moves it a little while there's sound, so a held note still looks alive. */
export function barHeight(fill: number, share: number, shimmer = 0): number {
  const h = 0.2 + 0.8 * fill * share * (1 + 0.18 * shimmer);
  return Math.max(0.2, Math.min(1, h));
}
