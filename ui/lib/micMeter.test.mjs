import test from "node:test";
import assert from "node:assert/strict";
import { barHeight, meterFill, meterGlide, musicFill, METER_BARS } from "./micMeter.ts";

test("the meter is empty for the room, the middle for talking, full for singing out", () => {
  assert.equal(meterFill(-5, 0, true), 0);
  assert.equal(meterFill(3, 0, true), 0);
  assert.ok(Math.abs(meterFill(13.5, 0, true) - 0.5) < 1e-9);
  assert.equal(meterFill(24, 0, true), 1);
  assert.equal(meterFill(40, 0, true), 1);
});

test("the meter is empty with no figure, an old one, or a song that isn't moving", () => {
  assert.equal(meterFill(null, 0, true), 0);
  assert.equal(meterFill(20, 401, true), 0);
  assert.equal(meterFill(20, 0, false), 0);
});

test("it rises faster than it falls, and comes to rest exactly", () => {
  assert.ok(meterGlide(0, 1) > 1 - meterGlide(1, 0));
  let v = 1, n = 0;
  while (v !== 0 && n < 500) { v = meterGlide(v, 0); n++; }
  assert.equal(v, 0);
  assert.ok(n < 60);                       // under a second of frames
});

test("bars are dots at rest and never leave their box", () => {
  for (const share of METER_BARS) {
    assert.equal(barHeight(0, share, 1), 0.2);
    for (const sh of [-1, 0, 1]) { const h = barHeight(1, share, sh); assert.ok(h >= 0.2 && h <= 1); }
  }
  assert.ok(barHeight(1, 1) > barHeight(1, 0.5));      // the middle bar is the tallest
});

test("the music meter sits at 40 to 90% for a song's usual ups and downs, and empty without music", () => {
  assert.ok(Math.abs(musicFill(0, 0, true) - 0.7) < 1e-9);
  assert.ok(Math.abs(musicFill(-6, 0, true) - 0.4) < 1e-9);
  assert.ok(Math.abs(musicFill(4, 0, true) - 0.9) < 1e-9);
  assert.equal(musicFill(10, 0, true), 1);
  assert.equal(musicFill(-14, 0, true), 0);
  assert.equal(musicFill(null, 0, true), 0);
  assert.equal(musicFill(0, 401, true), 0);
  assert.equal(musicFill(0, 0, false), 0);
});
