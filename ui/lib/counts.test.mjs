// npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { counts, kept } from "./counts.ts";
import { songStanding, nextReason } from "./endCard.ts";

test("a take that may not be you is kept but doesn't count", () => {
  assert.ok(kept({ coverage: 0.293, doubt: "talk" }) && !counts({ coverage: 0.293, doubt: "talk" }));
  assert.ok(!counts({ coverage: 0.11, doubt: "speaker" }));
  assert.ok(counts({ coverage: 0.293, doubt: null }) && counts({ coverage: 0.55 }));
  assert.ok(!kept({ coverage: 0.05 }) && !counts({ coverage: 0.05 }));
});

test("the end card's best and last leave out a take in doubt", () => {
  const tk = (id, recorded, score, doubt = null) => ({ id, track: { id: "s", name: "Behind the Wall", artist: "" }, recorded, score, coverage: 0.3, doubt });
  // sung for 20; then left playing while people talked: 33, in doubt; then sung for 25
  const history = [tk("a", "2026-12-05T20:00:00", 20), tk("b", "2026-12-06T17:15:00", 33, "talk")];
  assert.deepEqual(songStanding(history, "s", null, 25), { kind: "best", best: 20, last: 20, scores: [20, 25] });
  // said "It was me": it counts
  assert.equal(songStanding([history[0], { ...history[1], doubt: null }], "s", null, 25).best, 33);
  // a song with only a take in doubt: not sung yet, as far as what to sing next goes
  assert.equal(nextReason([history[1]], [], history[1].track, "2026-12-06T18:00:00").reason, "never");
});

test("a take that may not be you is never a new best on the end card", () => {
  const take = (id, score, extra = {}) => ({ id, track: { id: "s" }, recorded: `2026-12-0${id}`, score, coverage: 0.5, level: "relaxed", ...extra });
  const history = [take("1", 20), take("2", 90, { doubt: "talk" })];
  assert.equal(songStanding(history, "s", "2", 90), null, "nor any other standing: it isn't one of your scores yet (endCard.test.mjs)");
  assert.equal(songStanding([history[0], { ...history[1], doubt: null }], "s", "2", 90).kind, "best");
});
