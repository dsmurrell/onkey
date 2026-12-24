/** How your pitch line is drawn on a learned song: the arithmetic, apart from the canvas so it can be tested.
 *  Chosen by eye on 19 Nov 2026 from several versions of each (the others, and what they cost, are written up in
 *  the lab: later/line-lab.md). */

/** Where the line sits against its note's bar, in cents from the bar, for your error `e` (cents): on the bar
 *  within 30 cents, your real pitch from 80, a straight ramp between. So drifting off a note bends the line away
 *  from the bar; it used to sit flat within 50 cents and jump to your real pitch past that, which looked like a
 *  jerk in your voice that wasn't there. */
export function softSnap(e: number): number {
  const x = Math.abs(e);
  if (x <= 30) return 0;
  return Math.sign(e) * (x < 80 ? (x - 30) * 1.6 : x);
}

/** A note bar's verdict, from its frames judged so far (its first 80 ms, the scoop up, aren't judged):
 *  `n` frames judged, `can` of them where the singer is singing (their line is there within 80 ms), `sung` where
 *  you have a pitch, `ok` of those within a semitone of the note; `len`: the frames the whole bar will have.
 *    hit     you were on the note for half of what could be sung of it. Bars often run on past the singer's own
 *            note, and nobody can sing what the singer didn't: the part known to be unsingable isn't asked for.
 *    missed  (red; only once the bar is past) you were OFF the note for a quarter of the bar or more.
 *    neither untouched: not sung, or sung right but too little of it.
 *  Red used to mean "sung for a quarter of the bar and not hit", whatever the pitch: a bar sung perfectly for its
 *  first half and with no line after (the singer's note over, or a quiet tail) went red. On one play 22 of 33
 *  red bars had every sung frame on the note. */
export function barVerdict(j: { n: number; can: number; sung: number; ok: number }, len: number, past: boolean): "hit" | "missed" | null {
  if (j.ok / singable(j, len) >= 0.5) return "hit";
  return past && (j.sung - j.ok) / len >= 0.25 ? "missed" : null;
}

/** How many of a bar's `len` frames could be sung, as far as it's been judged: all of them less those where the
 *  singer wasn't singing; never under 80 ms' worth (or the whole bar, if it's shorter than that). */
export function singable(j: { n: number; can: number }, len: number): number {
  return Math.max(Math.min(len, 8), len - (j.n - j.can));
}

/** How solid the ball ("you, right now") is for how fast it's moving up or down the lane (semitones a second,
 *  smoothed): whole while it's still or drifting (under 10), gone by 30 (a leap between notes covers 2 or 3
 *  semitones in a tenth of a second), fading between. So a jump isn't a ball darting across the lane: it fades
 *  out where it was and in where your voice settles. */
export function ballCalm(speed: number): number {
  return Math.max(0, Math.min(1, 1 - (speed - 10) / 20));
}

/** Take out stray bits: a run of points lasting under `minFrames` (80 ms) with no other run within `apart` frames
 *  (0.15 s) either side. On a recorded take, 15 of 18 such bits were noise the pitch model briefly believed. The
 *  newest run counts as lone on its right until it has lasted `minFrames`, so a note's line begins that long after
 *  the note does (the ball, which is "now", doesn't wait for it). Points are in frame order; `u` NaN is no line.
 *  Changes `pts` in place. */
export function hideStray(pts: { f: number; u: number }[], minFrames = 8, apart = 15) {
  const runs: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    if (Number.isNaN(pts[i].u)) continue;
    let j = i;
    while (j + 1 < pts.length && !Number.isNaN(pts[j + 1].u)) j++;
    runs.push([i, j]); i = j;
  }
  const step = pts.length > 1 ? pts[1].f - pts[0].f : 1;
  runs.forEach(([a, b], k) => {
    if (pts[b].f - pts[a].f + step >= minFrames) return;
    if (k > 0 && pts[a].f - pts[runs[k - 1][1]].f < apart) return;
    if (k + 1 < runs.length && pts[runs[k + 1][0]].f - pts[b].f < apart) return;
    for (let i = a; i <= b; i++) pts[i].u = NaN;
  });
}
