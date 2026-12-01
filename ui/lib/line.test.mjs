import test from "node:test";
import assert from "node:assert/strict";
import { ballCalm, barVerdict, hideStray, singable, softSnap } from "./line.ts";

test("a bar sung right for its first half, with no line after, is never red", () => {
  // 32 frames; you sang 12, all on the note; the singer sang all of it: not enough for a hit, and not wrong
  assert.equal(barVerdict({ n: 32, can: 32, sung: 12, ok: 12 }, 32, true), null);
  // the same, but the singer's own note ends after 20 frames: 12 of the 20 that could be sung is a hit
  assert.equal(barVerdict({ n: 32, can: 20, sung: 12, ok: 12 }, 32, true), "hit");
});

test("a bar is red when you were off the note for a quarter of it, and only once it's past", () => {
  assert.equal(barVerdict({ n: 32, can: 32, sung: 20, ok: 6 }, 32, true), "missed");
  assert.equal(barVerdict({ n: 32, can: 32, sung: 20, ok: 6 }, 32, false), null);
  assert.equal(barVerdict({ n: 32, can: 32, sung: 20, ok: 14 }, 32, true), null);     // off for under a quarter
  assert.equal(barVerdict({ n: 32, can: 32, sung: 30, ok: 16 }, 32, true), "hit");    // half on it: hit, as before
  assert.equal(barVerdict({ n: 32, can: 32, sung: 0, ok: 0 }, 32, true), null);       // not sung
});

test("what could be sung of a bar is never under 80 ms, or the bar if it's shorter", () => {
  assert.equal(singable({ n: 32, can: 0 }, 32), 8);       // the singer's line missing altogether
  assert.equal(singable({ n: 5, can: 0 }, 5), 5);
  assert.equal(singable({ n: 10, can: 10 }, 32), 32);     // judged so far: nothing known to be unsingable
  assert.equal(barVerdict({ n: 32, can: 0, sung: 3, ok: 3 }, 32, true), null);
});

test("the ball is whole while it's still or drifting, and gone in a leap", () => {
  assert.equal(ballCalm(0), 1);
  assert.equal(ballCalm(10), 1);              // a slow slide: a semitone in a tenth of a second
  assert.equal(ballCalm(20), 0.5);
  assert.equal(ballCalm(30), 0);              // a leap: 3 semitones in a tenth of a second
  assert.equal(ballCalm(200), 0);
});

test("the line sits on the bar when you're close and at your real pitch when you're not, with no step between", () => {
  assert.equal(softSnap(20), 0);
  assert.equal(softSnap(-30), 0);
  assert.equal(softSnap(90), 90);
  assert.equal(softSnap(-200), -200);
  let prev = softSnap(-120);
  for (let e = -119; e <= 120; e++) {
    const c = softSnap(e);
    assert.ok(Math.abs(c - prev) <= 1.61, `a step at ${e}`);
    assert.ok(Math.abs(c) <= Math.abs(e));          // never further from the bar than you are
    prev = c;
  }
});

const line = (s) => [...s].map((c, i) => ({ f: i * 2, u: c === "." ? NaN : 60 }));
const shape = (pts) => pts.map(p => (Number.isNaN(p.u) ? "." : "x")).join("");

test("a lone bit under 80 ms goes; a long piece, or a short one beside another, stays", () => {
  const p = line("..........xx..........xxxxxxxx....xx..........");
  hideStray(p);
  assert.equal(shape(p), "......................xxxxxxxx....xx..........");
});

test("the newest piece isn't drawn until it has lasted 80 ms", () => {
  const young = line("xxxxxxxx..........xxx"); hideStray(young);
  assert.equal(shape(young), "xxxxxxxx.............");
  const grown = line("xxxxxxxx..........xxxx"); hideStray(grown);
  assert.equal(shape(grown), "xxxxxxxx..........xxxx");
});
