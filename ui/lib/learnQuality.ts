// How well a learned song was learned (src-tauri/src/quality.rs, measured when its syllable bars were made), and
// the one reason the "Learned with gaps" mark gives for it (components/PartlyLearned.tsx). Whether a song is marked
// at all is the engine's call (`partly_learned`: a ready song scoring under its threshold).

/** The measure kept with a song: its score (0..100), sung lyric lines with no singer line under them, bars off the
 *  line, and sung lines starting at or after the song's end. */
export type Quality = { score: number; empty_lines: number; sung_lines: number; bars_off: number; bars: number; past_end: number; v: number };

/** Why a song is partly learned, the first that holds: lyrics for another version (several lines start after the
 *  song has ended), the singer not heard under a fifth or more of the lines, else notes off. */
export type PartlyReason = { kind: "version" } | { kind: "unheard"; lines: number } | { kind: "notes" };

export function partlyReason(q: Quality): PartlyReason {
  const sung = Math.max(q.sung_lines, 0);
  if (q.past_end >= 3 || (sung > 0 && q.past_end >= 0.15 * sung)) return { kind: "version" };
  if (sung > 0 && q.empty_lines / sung >= 0.2) return { kind: "unheard", lines: q.empty_lines };
  return { kind: "notes" };
}
