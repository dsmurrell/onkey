// npm test (node's own test runner; lib/learningStrip.ts is plain TypeScript, its types stripped)
import { test } from "node:test";
import assert from "node:assert/strict";
import { gridColumns, learningNow, splitLearning, stripMax, stripRows, STRIP_ROWS } from "./learningStrip.ts";

const track = (id, name, artist = "The Paper Kites") => ({ id, name, artist, album: "", duration: 200 });
const lib = (id, name, more = {}) => ({ track: track(id, name), learned: "2026-12-01", fraction: 1, ready: true, best: null, ...more });
const job = (id, name, stage = "separating", fraction = 0.3) => ({ track_id: id, name, artist: "The Paper Kites", fraction, stage });
const take = (id, name, status, mode = "learn") => ({ name, artist: "The Paper Kites", track_id: id, status, mode, score: null, live: null, report: null });
const playing = (id, name, mode = "learn") => ({ mode, track: { ...track(id, name), art: "cover.jpg" }, learnTakes: 0 });
const fresh = t => ({ track: t, learned: null, fraction: 0, ready: false, best: null });
const names = songs => songs.map(s => (s.track ?? s).name);

test("nothing learning: no strip, the grid is the library as it came", () => {
  const songs = [lib("a", "Harbour Lights"), lib("b", "Paper Boats")];
  assert.deepEqual(learningNow(null, [], []), []);
  const { strip, grid } = splitLearning(songs, [], fresh);
  assert.deepEqual(strip, []);
  assert.deepEqual(grid, songs);
});

test("the song learning as it plays comes first, then the learners (latest first), then takes still learning", () => {
  const now = learningNow(playing("p", "Green Umbrella"),
    [take("t", "Slow Trains", "learning"), take("d", "Old Maps", "learned")],
    [job("j1", "Tin Roof", "words", 0.8), job("j2", "Quiet Engines", "queued", 0)]);
  assert.deepEqual(names(now), ["Green Umbrella", "Quiet Engines", "Tin Roof", "Slow Trains"]);
  assert.equal(now[0].art, "cover.jpg");          // the playing song keeps what the engine said of it
});

test("a song is in the strip once, however many ways it's learning", () => {
  const now = learningNow(playing("p", "Green Umbrella"), [take("p", "Green Umbrella", "learning", "sing"), take("j", "Tin Roof", "learning")],
    [job("p", "Green Umbrella"), job("j", "Tin Roof")]);
  assert.deepEqual(names(now), ["Green Umbrella", "Tin Roof"]);
});

test("a song being sung, or one whose first play has ended, isn't learning", () => {
  assert.deepEqual(learningNow(playing("p", "Green Umbrella", "sing"), [], []), []);
  assert.deepEqual(learningNow(playing("p", "Green Umbrella"), [take("p", "Green Umbrella", "learned")], []), []);
  // a take being scored, or one with no song id, is no row either
  assert.deepEqual(learningNow(null, [take("s", "Old Maps", "scoring", "sing"), { ...take("x", "Unnamed", "learning"), track_id: undefined }], []), []);
});

test("songs in the strip aren't in the grid, and come back once learned", () => {
  const songs = [lib("a", "Harbour Lights"), lib("b", "Paper Boats", { ready: false, fraction: 0.4 }), lib("c", "Night Ferry")];
  const learning = learningNow(null, [], [job("b", "Paper Boats"), job("n", "Tin Roof")]);
  const { strip, grid } = splitLearning(songs, learning, fresh);
  assert.deepEqual(names(strip), ["Tin Roof", "Paper Boats"]);
  assert.deepEqual(names(grid), ["Harbour Lights", "Night Ferry"]);
  assert.equal(strip[1], songs[1]);               // as the library has it (its cover, its heart)
  assert.deepEqual(strip[0], fresh(learning[0])); // not in the library yet
  // learned: its job is gone and the library now has it
  const after = splitLearning([lib("n", "Tin Roof"), ...songs], learningNow(null, [take("n", "Tin Roof", "learned")], [job("b", "Paper Boats")]), fresh);
  assert.deepEqual(names(after.strip), ["Paper Boats"]);
  assert.deepEqual(names(after.grid), ["Tin Roof", "Harbour Lights", "Night Ferry"]);
});

test("the grid keeps the library's order, the strip the learning order", () => {
  const songs = ["e", "d", "c", "b", "a"].map(id => lib(id, `Song ${id}`));
  const { strip, grid } = splitLearning(songs, [track("b", "Song b"), track("d", "Song d")], fresh);
  assert.deepEqual(strip.map(s => s.track.id), ["b", "d"]);
  assert.deepEqual(grid.map(s => s.track.id), ["e", "c", "a"]);
});

test("three rows, then +N more until expanded", () => {
  const five = ["Harbour Lights", "Paper Boats", "Night Ferry", "Tin Roof", "Old Maps"];
  assert.equal(STRIP_ROWS, 3);
  assert.deepEqual(stripRows([], false), { rows: [], more: 0 });
  assert.deepEqual(stripRows(five.slice(0, 3), false), { rows: five.slice(0, 3), more: 0 });
  assert.deepEqual(stripRows(five.slice(0, 4), false), { rows: five.slice(0, 3), more: 1 });
  assert.deepEqual(stripRows(five, false), { rows: five.slice(0, 3), more: 2 });
  assert.deepEqual(stripRows(five, true), { rows: five, more: 0 });
});

test("one row of the grid's columns shows, then +N more", () => {
  const five = ["Harbour Lights", "Paper Boats", "Night Ferry", "Tin Roof", "Old Maps"];
  assert.deepEqual([500, 640, 1023, 1024, 1290, 1399, 1400, 2000].map(gridColumns), [1, 2, 2, 3, 3, 3, 4, 4]);
  assert.deepEqual([1, 2, 3, 4].map(stripMax), [STRIP_ROWS, 2, 3, 4]);
  assert.deepEqual(stripRows(five, false, stripMax(gridColumns(1290))), { rows: five.slice(0, 3), more: 2 });
  assert.deepEqual(stripRows(five, false, stripMax(gridColumns(1500))), { rows: five.slice(0, 4), more: 1 });
  assert.deepEqual(stripRows(five, false, stripMax(gridColumns(800))), { rows: five.slice(0, 2), more: 3 });
});
