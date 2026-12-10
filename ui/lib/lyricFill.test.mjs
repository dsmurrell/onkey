// npm test
// (made-up lyrics only: "Paper Lanterns" by Velvet Harbour is not a real song)
import { test } from "node:test";
import assert from "node:assert/strict";
import { lineEnd, lineSung, lineSyllables, lineWords, shownLine, spreadFills, syllableFills } from "./lyricFill.ts";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const nearAll = (a, b) => { assert.equal(a.length, b.length); a.forEach((x, k) => near(x, b[k])); };

/** A learned song from its lines and syllable bars ([start frame, end frame, syllable]; frames of 10 ms). */
const learned = (lyrics, bars, extra = {}) =>
  ({ lyrics, cacheBars: bars.map(([s, e]) => [s, e, 60]), barText: bars.map(b => b[2]), mode: "sing", pace: null, ...extra });

const LINES = [[10, "Paper lanterns on the river"], [14, "Drifting slowly out to sea"], [30, "Carry every wish I whisper"]];
const BARS = [
  [1000, 1040, "pa"], [1040, 1080, "per"], [1100, 1150, "lan"], [1150, 1200, "terns"], [1210, 1240, "on"], [1240, 1260, "the"],
  [1280, 1330, "ri"], [1330, 1420, "ver"],                                  // (its last syllable runs past the next line's time)
  [1450, 1490, "drif"], [1490, 1530, "ting"], [1540, 1580, "slow"], [1580, 1620, "ly"], [1640, 1680, "out"], [1680, 1700, "to"],
  [1720, 1800, "sea"],
];
const song = learned(LINES, BARS);
const line = (s, k, t) => syllableFills(lineWords(s.lyrics[k][1]), s, s.lyrics[k][0], s.lyrics[k + 1]?.[0] ?? s.lyrics[k][0] + 4, t);

test("a line's words: split on spaces, a note for an empty line", () => {
  assert.deepEqual(lineWords("Paper lanterns on the river"), ["Paper", "lanterns", "on", "the", "river"]);
  assert.deepEqual(lineWords(""), ["♪"]);
  assert.deepEqual(lineWords(undefined), ["♪"]);
});

test("each syllable bar is given to its word, with its share of the word's letters", () => {
  const sy = lineSyllables(lineWords(LINES[0][1]), song, 10, 14);
  assert.deepEqual(sy.map(b => b.w), [0, 0, 1, 1, 2, 3, 4, 4]);
  nearAll(sy.map(b => b.part), [2 / 5, 3 / 5, 3 / 8, 5 / 8, 1, 1, 2 / 5, 3 / 5]);
  assert.deepEqual([sy[0].s, sy[0].e], [1000, 1040]);
  // the next line's bars are not this line's
  assert.deepEqual(lineSyllables(lineWords(LINES[1][1]), song, 14, 30).map(b => b.w), [0, 0, 1, 1, 2, 3, 4]);
});

test("punctuation, capitals and accents don't stop a syllable being found", () => {
  const s = learned([[5, "Río, RÍO... don't go!"]], [[500, 540, "rí"], [540, 580, "o"], [600, 640, "rí"], [640, 680, "o"], [700, 760, "don't"], [780, 840, "go"]]);
  const sy = lineSyllables(lineWords(s.lyrics[0][1]), s, 5, 9);
  assert.deepEqual(sy.map(b => b.w), [0, 0, 1, 1, 2, 3]);
  nearAll(sy.map(b => b.part), [2 / 3, 1 / 3, 2 / 3, 1 / 3, 1, 1]);
});

test("a run's later notes (no syllable of their own) and syllables that aren't in the line are left out", () => {
  const s = learned([[10, "Paper lanterns"]], [[1000, 1040, "pa"], [1040, 1060, ""], [1060, 1080, "per"], [1090, 1100, "zzz"], [1100, 1150, "lan"], [1150, 1200, "terns"]]);
  assert.deepEqual(lineSyllables(["Paper", "lanterns"], s, 10, 14).map(b => [b.w, b.s]), [[0, 1000], [0, 1060], [1, 1100], [1, 1150]]);
});

test("a syllable found only more than three words on is another line's", () => {
  const s = learned([[10, "one two three four five six"]], [[1000, 1040, "six"], [1050, 1090, "one"]]);
  assert.deepEqual(lineSyllables(lineWords(s.lyrics[0][1]), s, 10, 14).map(b => b.w), [0]);
});

test("the line before's last syllable, sung just before this line's time, doesn't light this line's later word", () => {
  // "me" ends the line before, 0.4 s before this line's time, and is also this line's third word
  const s = learned([[16, "Hold the light for me"], [20, "Stay with me tonight"]],
    [[1960, 1990, "me"], [2010, 2050, "stay"], [2060, 2090, "with"], [2100, 2140, "me"], [2150, 2170, "to"], [2170, 2250, "night"]]);
  const sy = lineSyllables(lineWords(s.lyrics[1][1]), s, 20, 24);
  assert.deepEqual(sy.map(b => [b.w, b.s]), [[0, 2010], [1, 2060], [2, 2100], [3, 2150], [3, 2170]]);
  assert.deepEqual(line(s, 1, 19.95), [0, 0, 0, 0]);
  // but the line's own first word sung early does count
  const early = learned(s.lyrics, [[1970, 2040, "stay"], [2060, 2090, "with"]]);
  assert.deepEqual(lineSyllables(lineWords(s.lyrics[1][1]), early, 20, 24).map(b => [b.w, b.s]), [[0, 1970], [1, 2060]]);
});

test("words fill as their own syllables are sung, 0.1 s early", () => {
  assert.deepEqual(line(song, 0, 9.8), [0, 0, 0, 0, 0]);
  nearAll(line(song, 0, 10.1), [(2 / 5) * 0.5, 0, 0, 0, 0]);            // half of "pa"
  nearAll(line(song, 0, 10.3), [2 / 5, 0, 0, 0, 0]);                    // "pa" sung, "per" about to start
  nearAll(line(song, 0, 10.5), [2 / 5 + (3 / 5) * 0.5, 0, 0, 0, 0]);
  nearAll(line(song, 0, 11.15), [1, (3 / 8) * (25 / 50), 0, 0, 0]);
  assert.deepEqual(line(song, 0, 14.2), [1, 1, 1, 1, 1]);
  // a word's fill never goes back as the line is sung
  let prev = [0, 0, 0, 0, 0];
  for (let t = 9.5; t < 14.5; t += 0.02) {
    const f = line(song, 0, t);
    f.forEach((v, k) => assert.ok(v >= prev[k] - 1e-9 && v <= 1, `word ${k} at ${t}`));
    prev = f;
  }
});

test("a word whose bars have all been sung is lit, though their letters fell short of it", () => {
  // "lanterns" has only "lan" (3 of its 8 letters)
  const s = learned([[10, "Paper lanterns"]], [[1000, 1040, "pa"], [1040, 1080, "per"], [1100, 1150, "lan"]]);
  nearAll(line(s, 0, 11.3), [1, (3 / 8) * (40 / 50)]);
  assert.deepEqual(line(s, 0, 11.5), [1, 1]);
});

test("a word with no bar of its own waits for the word before it, and is lit once the next word starts", () => {
  // no bar for "on" or "the"
  const s = learned([[10, "Paper lanterns on the river"], [16, "Drifting slowly out to sea"]],
    [[1000, 1040, "pa"], [1040, 1080, "per"], [1100, 1150, "lan"], [1150, 1300, "terns"], [1400, 1450, "ri"], [1450, 1500, "ver"]]);
  // by the line's time alone "on" would have been lit by now: "lanterns" is still being sung, so it isn't
  near(spreadFills(lineWords(s.lyrics[0][1]), 10, 16, 12.5)[2], 1);
  const mid = line(s, 0, 12.5);
  assert.ok(mid[1] > 0 && mid[1] < 1);
  assert.deepEqual(mid.slice(2), [0, 0, 0]);
  // "lanterns" sung: the words without bars follow
  assert.deepEqual(line(s, 0, 13.2).slice(0, 4), [1, 1, 1, 1]);
  // "river" is sung sooner than the guess for "the" says: "the" is lit as "river" starts, not left grey behind it
  const late = learned([[12, "on the river"]], [[1210, 1260, "ri"], [1260, 1300, "ver"]]);
  assert.equal(spreadFills(["on", "the", "river"], 12, 16, 12.05)[1], 0);
  const f = syllableFills(["on", "the", "river"], late, 12, 16, 12.05);
  assert.equal(f[1], 1);
  assert.ok(f[2] > 0 && f[2] < 1);
});

test("without bars, words are spread over the line at the singer's pace", () => {
  // "Paper" is two syllables: 0.2 s each by default, lit from 0.1 s early
  nearAll(spreadFills(["Paper", "lanterns"], 10, 20, 10.1), [0.5, 0]);
  nearAll(spreadFills(["Paper", "lanterns"], 10, 20, 10.4), [1, 0.25]);
  // a measured pace is used, but never slower than 0.25 s a syllable
  nearAll(spreadFills(["Paper", "lanterns"], 10, 20, 10.15, 0.1), [1, 0.25]);
  nearAll(spreadFills(["Paper", "lanterns"], 10, 20, 10.15, 1), [0.5, 0]);
  // a short line is squeezed: its last word starts 0.6 s before the next line
  const sq = spreadFills(["Paper", "lanterns"], 10, 10.8, 10.2);
  assert.equal(sq[0], 1);
  assert.ok(sq[1] > 0 && sq[1] < 1);
  assert.deepEqual(spreadFills(["Paper", "lanterns"], 10, 20, 9), [0, 0]);
});

test("when a line's own syllables are sung", () => {
  assert.deepEqual(lineSung(song, 0), { first: 1000, last: 1420 });
  assert.deepEqual(lineSung(song, 1), { first: 1450, last: 1800 });
  assert.equal(lineSung(song, 2), null);
});

test("a line stays up until its last syllable is sung", () => {
  // (i is the line whose time has come: 0.4 s before 14.0 that's line 1)
  assert.equal(shownLine(song, 0, 12), 0);
  assert.equal(shownLine(song, 1, 13.7), 0);
  assert.equal(shownLine(song, 1, 14.19), 0);
  assert.equal(shownLine(song, 1, 14.2), 1);                              // "ver" ended at 14.20
  assert.equal(shownLine(song, 1, 20), 1);
  // not on a first play, nor on a song learned without syllable bars
  assert.equal(shownLine({ ...song, mode: "learn" }, 1, 13.7), 1);
  assert.equal(shownLine({ ...song, barText: [] }, 1, 13.7), 1);
  // nor for an empty line (an instrumental mark)
  const gap = learned([[10, ""], [14, "Drifting slowly out to sea"]], BARS);
  assert.equal(shownLine(gap, 1, 13.7), 1);
});

test("a held last note gives way when the next line's first syllable starts, or a second into its time", () => {
  const bars = BARS.map(b => b[2] === "ver" ? [1330, 1560, "ver"] : b);
  const held = learned(LINES, bars);
  assert.equal(shownLine(held, 1, 14.3), 0);
  assert.equal(shownLine(held, 1, 14.45), 1);                             // "drif" starts at 14.50, lit 0.1 s early
  // the next line has no syllables of its own: a second into its time at most
  const alone = learned(LINES, bars.filter(b => b[0] < 1450));
  assert.equal(shownLine(alone, 1, 14.9), 0);
  assert.equal(shownLine(alone, 1, 15), 1);
});

test("when a line's singing ends: its last bar on a learned song, else a guess from its words", () => {
  near(lineEnd(song, 0), 14.2);
  near(lineEnd(song, 1), 18);
  // no bars in the line: about 0.45 s a word plus a second, never past the next line
  const first = { lyrics: LINES, cacheBars: [], barText: [], mode: "learn", pace: null };
  near(lineEnd(first, 0), 10 + 1 + 0.45 * 5);
  near(lineEnd(first, 1), 14 + 1 + 0.45 * 5);
  near(lineEnd(first, 2), 30 + 1 + 0.45 * 5);
  near(lineEnd({ ...first, lyrics: [[10, "Paper lanterns on the river tonight and every night"], [12, "Drifting"]] }, 0), 12);
  near(lineEnd({ ...first, lyrics: [[10, ""], [20, "Drifting"]] }, 0), 10);
  // a line written without spaces: about a syllable a character
  near(lineEnd({ ...first, lyrics: [[10, "かみのとうろう"], [30, ""]] }, 0), 10 + 1 + 0.45 * 7);
});

test("a line shows two seconds before it's sung, once the line before has been sung", () => {
  // (i is the line whose time has come, 0.4 s early: here still line 0)
  const lines = [[10, "Paper lanterns on the river"], [16, "Drifting slowly out to sea"], [20.5, "Carry every wish I whisper"]];
  const bars = BARS.map(([s, e, w]) => s >= 1450 ? [s + 150, e + 150, w] : [s, e, w]);       // line 1's singing: 16.0 to 19.5
  const s = learned(lines, bars);
  assert.equal(shownLine(s, 0, 13.9), 0);
  assert.equal(shownLine(s, 0, 14.2), 1);                                  // line 0 ended at 14.2: line 1 then, 1.8 s early
  // a line still being sung stays: line 1 ends at 19.5, so line 2 comes then, not at 19.5 - ... earlier
  assert.equal(shownLine(s, 1, 19.49), 1);
  assert.equal(shownLine(s, 1, 19.5), 2);
  // a first play (no bars): by the guess of when the line's singing ends (10 + 1 + 0.45 x 5 = 13.25)
  const first = { lyrics: lines, cacheBars: [], barText: [], mode: "learn", pace: null };
  assert.equal(shownLine(first, 0, 13.9), 0);
  assert.equal(shownLine(first, 0, 14), 1);
  const tight = { ...first, lyrics: [[10, "Paper lanterns on the river"], [13.5, "Drifting slowly out to sea"]] };
  assert.equal(shownLine(tight, 0, 12.6), 0);                              // still sung until 13.25
  assert.equal(shownLine(tight, 0, 13.25), 1);
  // not across an instrumental break (its countdown shows the line coming), nor to an empty line
  assert.equal(shownLine(song, 1, 29.2), 1);
  const mark = learned([[10, "Paper lanterns on the river"], [16, ""]], BARS);
  assert.equal(shownLine(mark, 0, 15.5), 0);
});
