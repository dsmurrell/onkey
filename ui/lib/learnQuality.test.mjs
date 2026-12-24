// npm test (node's own test runner; lib/learnQuality.ts is plain TypeScript, its types stripped)
import { test } from "node:test";
import assert from "node:assert/strict";
import { partlyReason } from "./learnQuality.ts";

const q = (o) => ({ score: 50, empty_lines: 0, sung_lines: 40, bars_off: 0, bars: 200, past_end: 0, v: 1, ...o });

test("lyrics for another version come first: 3 lines past the end, or 15% of the sung lines", () => {
  assert.deepEqual(partlyReason(q({ past_end: 3, empty_lines: 20 })), { kind: "version" });
  assert.deepEqual(partlyReason(q({ past_end: 2, sung_lines: 12, empty_lines: 6 })), { kind: "version" }, "2 of 12 is over 15%");
  assert.deepEqual(partlyReason(q({ past_end: 2, sung_lines: 40, empty_lines: 10 })), { kind: "unheard", lines: 10 }, "2 of 40 isn't");
});

test("the singer not heard under a fifth of the lines says how many", () => {
  assert.deepEqual(partlyReason(q({ empty_lines: 8 })), { kind: "unheard", lines: 8 });
  assert.deepEqual(partlyReason(q({ empty_lines: 7, bars_off: 120 })), { kind: "notes" }, "7 of 40 is under a fifth: the notes, then");
});

test("otherwise the notes", () => {
  assert.deepEqual(partlyReason(q({ bars_off: 100 })), { kind: "notes" });
  assert.deepEqual(partlyReason(q({ sung_lines: 0 })), { kind: "notes" }, "nothing to divide by");
});
