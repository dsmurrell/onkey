// The Sing page's lyric word fill, as pure functions (components/LiveBits.tsx draws it): which syllable bars are a
// line's, how far each word has been sung, when a line's singing ends, and which line shows.
import type { SongState } from "./session";

/** What these need of the song being followed. */
export type FillSong = Pick<SongState, "lyrics" | "cacheBars" | "barText" | "mode" | "pace">;

/** The syllable bars sung in a line (from half a second before its time to the next line's), each with the word it's
 *  in and the share of that word's letters it holds: each bar's syllable is found in the line's letters, in order. */
export function lineSyllables(words: string[], song: FillSong, start: number, end: number) {
  // (every letter counts, accented ones too: a Spanish "zón" is three letters, as the bars' letters are)
  const letters = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  const wl = words.map(w => letters(w).length);
  const bars = song.cacheBars.map((b, i) => [b[0], b[1], i] as const)
    .filter(([s]) => s >= (start - 0.5) * 100 && s < end * 100).sort((x, y) => x[0] - y[0]);
  // the line's letters in a row, the word each is in, and where each word begins
  const row = words.map(letters).join("");
  const inWord = words.flatMap((_, k) => Array<number>(wl[k]).fill(k));
  const from = wl.map((_, k) => wl.slice(0, k).reduce((a, b) => a + b, 0));
  const out: { w: number; s: number; e: number; part: number }[] = [];
  let at = 0;
  for (const [s, e, i] of bars) {
    const syl = letters(song.barText[i] ?? "");
    if (!syl) continue;                                       // a run's later notes ("~") belong to the syllable before
    // each syllable is found in the line, on from the last: counted off letter by letter instead, a word with no bar
    // of its own (no clear pitch) was given the next word's syllable and the rest of the line ran a word behind, and
    // the line before's last syllables, sung in the half second before this line's time, were taken as this line's
    // first. Not in the line, or only further on than a few words with no bars of their own: another line's, left out
    const p = row.indexOf(syl, at);
    if (p < 0 || inWord[p] > (inWord[at] ?? words.length) + 3) continue;
    // a syllable sung before the line's time counts only if it's the word expected next: else it's the line before's
    // last syllable found again further into this line (a short one like "be" or "on"), which skipped the line's
    // first words and lit them all at once
    if (s < start * 100 && inWord[p] !== (inWord[at] ?? -1)) continue;
    const w = inWord[p];
    out.push({ w, s, e, part: Math.min(syl.length, from[w] + wl[w] - p) / wl[w] });
    at = p + syl.length;
  }
  return out;
}

/** A lyric line's words, as the Lyrics show them. */
export const lineWords = (text: string | undefined) => (text || "♪").split(" ");

/** When line k's own syllables are sung (bar frames): its first's start and its last's end. None without any. */
export function lineSung(song: FillSong, k: number) {
  const lyr = song.lyrics, start = lyr[k][0], end = lyr[k + 1]?.[0] ?? start + 4;
  const sy = lineSyllables(lineWords(lyr[k][1]), song, start, end);
  return sy.length ? { first: Math.min(...sy.map(b => b.s)), last: Math.max(...sy.map(b => b.e)) } : null;
}

/** How far each word of the current line has been sung (0..1), from the syllable bars inside the line
 *  (lineSyllables): each fills as its bar plays. */
export function syllableFills(words: string[], song: FillSong, start: number, end: number, t: number) {
  const fills = words.map(() => 0);
  const got = words.map(() => 0);
  const hasBar = words.map(() => false);
  const lastEnd = words.map(() => -Infinity);
  // a word starts filling 0.1 s before its first syllable is sung (a little early, never late)
  const now = t * 100 + 10;
  for (const { w, s, e, part } of lineSyllables(words, song, start, end)) {
    got[w] += part * Math.max(0, Math.min(1, (now - s) / Math.max(1, e - s)));
    hasBar[w] = true;
    lastEnd[w] = Math.max(lastEnd[w], e);
  }
  // a word whose bars have all been sung is sung, though their letters fell short of its own (a syllable given to
  // the word before or after): else it stayed part-lit to the line's end
  for (let k = 0; k < words.length; k++) if (hasBar[k] && t * 100 >= lastEnd[k]) got[k] = 1;
  // a word with no bar of its own (no clear pitch, or the bars' words couldn't be given back) fills as the spread
  // says (see spreadFills), or once the next word has started if that's sooner. The spread is only a guess, so it
  // never runs ahead of the singing: such a word waits for the word before it to fill, else it lit while the words
  // before it were still being sung, two places lit in one line
  const spread = spreadFills(words, start, end, t, song.pace);
  for (let k = 0; k < words.length; k++) fills[k] = Math.min(1, hasBar[k] ? got[k] : k > 0 && fills[k - 1] < 1 ? 0 : spread[k]);
  for (let k = words.length - 2; k >= 0; k--) if (fills[k] === 0 && fills[k + 1] > 0) fills[k] = 1;
  return fills;
}

/** Syllables in a word, roughly (groups of vowels, a silent final e): to space a line's words in time. */
function syllables(w: string) {
  const s = w.toLowerCase().replace(/[^a-z']/g, "");
  let g = s.split(/[^aeiouy]+/).filter(Boolean).length;
  if (s.endsWith("e") && s.length > 3 && g > 1) g--;
  return Math.max(1, g);
}

/** The singer's pace when nothing's known (s per syllable, word start to word start), and the slowest used:
 *  measured on first plays (Shallow, Castle on the Hill: 535 words, wav2vec2's word starts), a pace no slower
 *  than 0.25 s lights 96% of words no more than 0.1 s after they're sung (median 0.55 s before). */
const PACE_DEFAULT = 0.2, PACE_MAX = 0.25;

/** How far each word of a line is sung (0..1) where there are no syllable bars to say (a first play, a song
 *  learned without them): word k starts at the line's start plus the syllables before it at the singer's pace
 *  (`pace`, from the play's line-ups of the words heard, else PACE_DEFAULT; never slower than PACE_MAX),
 *  squeezed so the last starts 0.6 s before the next line, and lights 0.1 s early, over its predicted length. */
export function spreadFills(words: string[], start: number, end: number, t: number, pace?: number | null) {
  const p = Math.min(pace ?? PACE_DEFAULT, PACE_MAX);
  const starts: number[] = [];
  let acc = 0;
  for (const w of words) { starts.push(start + acc); acc += syllables(w) * p; }
  const last = end - 0.6;
  if (starts.length > 1 && starts[starts.length - 1] > last) {
    const k = Math.max(0, last - start) / (starts[starts.length - 1] - start);
    for (let i = 0; i < starts.length; i++) starts[i] = start + (starts[i] - start) * k;
  }
  return words.map((w, k) => {
    const a = starts[k] - 0.1, b = Math.max(a + 0.15, (starts[k + 1] ?? starts[k] + syllables(w) * p) - 0.1);
    return Math.max(0, Math.min(1, (t - a) / (b - a)));
  });
}

/** When line i's singing ends (song seconds): its last syllable bar on a learned song; otherwise an estimate
 *  from its length in words (about 0.45 s a word plus a second), never past the next line. */
export function lineEnd(song: FillSong, i: number) {
  const lyr = song.lyrics, t0 = lyr[i][0], nx = lyr[i + 1]?.[0] ?? t0 + 6;
  if (song.cacheBars?.length) {
    let end = -Infinity;
    // (a bar that starts in the 0.2 s before a line's time is that line's first, so not this one's last: counted
    // here too, as it was, a line's singing "ended" after the next line began and the next never showed early)
    for (const [s, e] of song.cacheBars) if (s >= (t0 - 0.2) * 100 && s < (nx - 0.2) * 100 && e > end) end = e;
    if (Number.isFinite(end)) return end / 100;
  }
  // words, or the characters of a line written without spaces (Chinese, Japanese, Korean: about a syllable each)
  const text = lyr[i][1].trim();
  const cjk = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu) || []).length;
  const n = text ? Math.max(text.split(/\s+/).length, cjk) : 0;
  return Math.min(nx, t0 + (n ? 1 + 0.45 * n : 0));
}

/** The line showing at song time `time`, given the line whose time has come (`i`, live.lyricIndex: LINE_LEAD s
 *  early). On a learned song a line still being sung stays until its last syllable is (a second into the next line's
 *  time at most): else a line whose singing runs up to the next one's time was taken away before its last words lit
 *  (a line whose last words are sung after the next line's time). Not once the next line's own first syllable starts
 *  (0.1 s before, as its word lights): a held last note, or one the bars end late, kept the line while the next was
 *  being sung. */
export function shownLine(song: FillSong, i: number, time: number) {
  const lyr = song.lyrics;
  if (i > 0 && song.mode === "sing" && song.barText?.length && lyr[i - 1][1].trim() && time < lyr[i][0] + 1) {
    const before = lineSung(song, i - 1), after = lineSung(song, i);
    if (before && time * 100 < before.last && !(after && time * 100 + 10 >= after.first)) return i - 1;
  }
  // the next line, read before it's sung: up to LINE_EARLY s before its time, once this line's singing is over
  // (never while it's still sung, and not across an instrumental break, whose countdown shows the line coming)
  const next = lyr[i + 1];
  if (i >= 0 && next && next[1].trim() && time >= next[0] - LINE_EARLY) {
    const end = lineEnd(song, i);
    if (time >= end && next[0] - end < BREAK_S) return i + 1;
  }
  return i;
}

/** How long before a line is sung it shows, where the line before has been sung by then: time to read its first
 *  words (the eyes run two or three words ahead of the voice). Its words still light as they're sung. */
export const LINE_EARLY = 2;
/** From the end of a line's singing to the next line: this long or more is an instrumental break (the Lyrics show a
 *  countdown to the next line). */
export const BREAK_S = 3.5;
