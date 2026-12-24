// npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardScore, localNow, nextReason, readCard, sinceSung, songStanding } from "./endCard.ts";

test("not sung for: days, then weeks, then months", () => {
  assert.deepEqual(sinceSung(7), { unit: "days", n: 7 });
  assert.deepEqual(sinceSung(13), { unit: "days", n: 13 });
  assert.deepEqual(sinceSung(14), { unit: "weeks", n: 2 });
  assert.deepEqual(sinceSung(59), { unit: "weeks", n: 8 });
  assert.deepEqual(sinceSung(60), { unit: "months", n: 2 });
  assert.deepEqual(sinceSung(400), { unit: "months", n: 13 });
  assert.deepEqual(sinceSung(0), { unit: "days", n: 1 });
});

test("the card's score follows the take just sung", () => {
  const take = (version, status, extra = {}) => ({ name: "S", artist: "A", status, score: null, live: null, report: null, version, ...extra });
  assert.deepEqual(cardScore([take(3, "done", { score: 50 }), take(4, "scoring", { live: 71 })], 4), { state: "scoring", live: 71 });
  assert.deepEqual(cardScore([take(4, "done", { score: 74, report: "t1" })], 4), { state: "done", score: 74, report: "t1", doubt: null });
  // kept as "Maybe not you": the card is told, so it can say so and offer "It was me"
  assert.deepEqual(cardScore([take(4, "done", { score: 95, report: "t1", doubt: "speaker" })], 4), { state: "done", score: 95, report: "t1", doubt: "speaker" });
  // scored unsung after all: such takes aren't listed, and there's no score to show
  assert.deepEqual(cardScore([take(3, "done", { score: 50 })], 4), { state: "none" });
  assert.deepEqual(cardScore([take(4, "failed")], 4), { state: "none" });
});

test("a card is read as the engine sent it", () => {
  const track = id => ({ id, name: id, artist: "", album: "", duration: 200 });
  assert.equal(readCard(null), null);
  assert.equal(readCard({ version: 4 }), null);
  const c = readCard({ version: 4, track: track("a"), next: { track: track("b"), learned: false, paused: true }, suggestions: null });
  assert.deepEqual(c.next, { track: track("b"), learned: false, paused: true });
  assert.equal(c.suggestions, null, "the songs to suggest follow");
  const full = readCard({ version: 4, track: track("a"), next: null,
    suggestions: [{ track: track("c"), reason: "practise", score: 62 }, { track: track("d"), reason: "while", days: 14 },
                  { track: track("e"), reason: "favourite" }, { track: track("f"), reason: "never" }] });
  assert.equal(full.next, null);
  assert.equal(full.skip, null);
  // finished while paused: the app's next song, unseen
  assert.deepEqual(readCard({ version: 5, track: track("a"), next: null, skip: { app: "Spotify" }, suggestions: [] }).skip, { app: "Spotify" });
  // a take the speakers drowned out: the card says so (only when the engine said it)
  assert.equal(full.drowned, false);
  assert.equal(readCard({ version: 5, track: track("a"), next: null, drowned: true, suggestions: [] }).drowned, true);
  assert.deepEqual(full.suggestions.map(s => s.track.id), ["c", "d", "e"], "three at most");
});

const sung = (id, song, recorded, score, more = {}) => ({ id, track: { id: song, name: song, artist: "", album: "", duration: 200 }, recorded, score, coverage: 0.8, level: "relaxed", ...more });

test("a take that may not be you has no standing on its song until it's yours", () => {
  const earlier = [sung("t2", "paper-kites", "2026-12-01T10:00:00", 80), sung("t1", "paper-kites", "2026-11-20T10:00:00", 70)];
  // the song's own singer through the speakers scored 95: not a new best, not "95 · your best 80", no dot on the line
  assert.equal(songStanding(earlier, "paper-kites", "t3", 95, true), null, "the session says it's in doubt (History hasn't it yet)");
  assert.equal(songStanding([sung("t3", "paper-kites", "2026-12-05T10:00:00", 95, { doubt: "speaker" }), ...earlier], "paper-kites", "t3", 95), null, "History says so");
  assert.equal(songStanding([sung("t3", "first-light", "2026-12-05T10:00:00", 95, { doubt: "talk" })], "first-light", "t3", 95), null, "nor \"your first score on it\"");
  // "It was me": it stands like any other
  assert.deepEqual(songStanding([sung("t3", "paper-kites", "2026-12-05T10:00:00", 95), ...earlier], "paper-kites", "t3", 95),
                   { kind: "best", best: 80, last: 80, scores: [70, 80, 95] });
  // and an earlier take still in doubt isn't one of your scores
  assert.deepEqual(songStanding([sung("t4", "paper-kites", "2026-12-06T10:00:00", 60), sung("t3", "paper-kites", "2026-12-05T10:00:00", 95, { doubt: "speaker" }), ...earlier], "paper-kites", "t4", 60),
                   { kind: "under", best: 80, last: 80, scores: [70, 80, 60] });
});

test("how the take just sung stands on its song", () => {
  const history = [sung("t4", "paper-kites", "2026-12-05T10:00:00", 36), sung("t3", "paper-kites", "2026-12-01T10:00:00", 45),
                   sung("t2", "paper-kites", "2026-11-20T10:00:00", 58), sung("t1", "paper-kites", "2026-11-10T10:00:00", 3, { coverage: 0.04 }),
                   sung("x1", "tin-roof", "2026-12-02T10:00:00", 99)];
  assert.deepEqual(songStanding(history, "paper-kites", "t4", 36), { kind: "under", best: 58, last: 45, scores: [58, 45, 36] });
  // History hasn't the take yet: every take there is an earlier one
  assert.deepEqual(songStanding(history.slice(1), "paper-kites", "t4", 36), { kind: "under", best: 58, last: 45, scores: [58, 45, 36] });
  assert.equal(songStanding(history, "paper-kites", "t4", 61).kind, "best");
  assert.equal(songStanding(history, "paper-kites", "t4", 58).kind, "under", "level with your best isn't a new best");
  // a play-through barely sung isn't an earlier score
  assert.deepEqual(songStanding([sung("t2", "old-maps", "2026-12-05T10:00:00", 40), sung("t1", "old-maps", "2026-12-01T10:00:00", 2, { coverage: 0.05 })], "old-maps", "t2", 40),
                   { kind: "first", best: null, last: null, scores: [40] });
  assert.equal(songStanding(history, "paper-kites", "t4", null), null, "no score, nothing to say");
  // like with like: earlier takes at another level aren't compared
  const levels = [sung("b3", "night-ferry", "2026-12-05T10:00:00", 50, { level: "pro" }), sung("b2", "night-ferry", "2026-12-03T10:00:00", 44, { level: "pro" }),
                  sung("b1", "night-ferry", "2026-12-01T10:00:00", 90)];
  assert.deepEqual(songStanding(levels, "night-ferry", "b3", 50), { kind: "best", best: 44, last: 44, scores: [44, 50] });
  const many = Array.from({ length: 20 }, (_, i) => sung(`m${i}`, "salt-and-cedar", `2026-11-${String(i + 1).padStart(2, "0")}T10:00:00`, 40 + i));
  assert.equal(songStanding(many, "salt-and-cedar", null, 70).scores.length, 12);
});

test("why the song up next: as the library picks say it", () => {
  const now = "2026-12-05T21:00:00";
  const track = id => ({ id, name: id, artist: "", album: "", duration: 200 });
  const history = [sung("a1", "window-seat", "2026-12-03T10:00:00", 91), sung("a0", "window-seat", "2026-10-01T10:00:00", 40),
                   sung("b1", "quiet-engines", "2026-11-14T10:00:00", 70), sung("b2", "slow-trains", "2026-10-01T10:00:00", 66),
                   sung("c1", "harbour-song", "2026-12-04T10:00:00", 12, { coverage: 0.2 }), sung("d1", "green-umbrella", "2026-12-04T10:00:00", 5, { coverage: 0.03 }),
                   // sung properly a fortnight ago, joined in on yesterday: the proper take's score
                   sung("e2", "paper-boats", "2026-12-04T10:00:00", 9, { coverage: 0.2 }), sung("e1", "paper-boats", "2026-11-21T10:00:00", 62)];
  const library = [{ track: track("harbour-song"), favorite: true }, { track: track("tin-roof"), favorite: true }];
  assert.deepEqual(nextReason(history, library, track("window-seat"), now), { track: track("window-seat"), reason: "practise", score: 91 });
  assert.deepEqual(nextReason(history, library, track("quiet-engines"), now), { track: track("quiet-engines"), reason: "practise", score: 70 });
  assert.deepEqual(nextReason(history, library, track("slow-trains"), now), { track: track("slow-trains"), reason: "while", days: 65 });
  assert.deepEqual(nextReason(history, library, track("paper-boats"), now), { track: track("paper-boats"), reason: "practise", score: 62 });
  // only ever joined in on, yesterday: no score to quote, not a while ago; a favourite says so, another says nothing
  assert.equal(nextReason(history, library, track("harbour-song"), now).reason, "favourite");
  assert.equal(nextReason(history, [], track("harbour-song"), now), null);
  // never sung (a play-through isn't singing), favourite or not
  assert.equal(nextReason(history, library, track("green-umbrella"), now).reason, "never");
  assert.equal(nextReason(history, library, track("tin-roof"), now).reason, "never");
  assert.equal(localNow(new Date(2026, 11, 5, 9, 4, 7)), "2026-12-05T09:04:07");
});
