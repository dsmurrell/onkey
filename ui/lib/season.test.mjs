// npm test: the seasonal look's date rule and its snow (lib/season.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEASON, flakeCount, inSeason, newFlake, seasonNow, seasonalLook, stepFlakes } from "./season.ts";

const day = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test("the season: 1 December to 1 January, both included, every year, by the local date", () => {
  assert.deepEqual(SEASON, { from: [12, 1], to: [1, 1] });
  assert.equal(inSeason(day(2026, 11, 30, 23)), false, "the evening before");
  assert.equal(inSeason(day(2026, 12, 1, 0)), true, "from midnight on 1 December");
  assert.equal(inSeason(day(2026, 12, 24)), true);
  assert.equal(inSeason(day(2026, 12, 31, 23)), true);
  assert.equal(inSeason(day(2027, 1, 1, 23)), true, "New Year's Day, to its end");
  assert.equal(inSeason(day(2027, 1, 2, 0)), false, "gone on 2 January");
  assert.equal(inSeason(day(2027, 6, 15)), false);
  assert.equal(inSeason(day(2027, 12, 1)), true, "back next year");
});

test("a season inside one year, and one of a single day", () => {
  const spring = { from: [3, 20], to: [4, 10] };
  assert.equal(inSeason(day(2027, 3, 19), spring), false);
  assert.equal(inSeason(day(2027, 3, 20), spring), true);
  assert.equal(inSeason(day(2027, 4, 10), spring), true);
  assert.equal(inSeason(day(2027, 4, 11), spring), false);
  assert.equal(inSeason(day(2027, 12, 25), spring), false);
  assert.equal(inSeason(day(2027, 12, 25), { from: [12, 25], to: [12, 25] }), true);
});

test("forced on or off (development) whatever the date; the Settings switch turns the look off, never on out of season", () => {
  assert.equal(seasonNow(day(2027, 6, 15), "on"), true);
  assert.equal(seasonNow(day(2026, 12, 24), "off"), false);
  assert.equal(seasonNow(day(2026, 12, 24), null), true);
  assert.equal(seasonalLook(day(2026, 12, 24), true), true);
  assert.equal(seasonalLook(day(2026, 12, 24), false), false, "switched off in Settings");
  assert.equal(seasonalLook(day(2027, 6, 15), true), false, "out of season");
  assert.equal(seasonalLook(day(2027, 6, 15), true, "on"), true);
  assert.equal(seasonalLook(day(2027, 6, 15), false, "on"), false, "the switch still counts when forced");
  assert.equal(seasonalLook(day(2026, 12, 24), true, "off"), false);
});

test("the snow: a few dozen flakes at most, falling, and the sky clears once it stops snowing", () => {
  assert.equal(flakeCount(200, 100), 12);
  assert.equal(flakeCount(1200, 700), 53);
  assert.equal(flakeCount(4000, 3000), 60);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let flakes = Array.from({ length: 30 }, () => newFlake(800, 600, false, rnd));
  assert.ok(flakes.every(f => f.x >= 0 && f.x <= 800 && f.y >= 0 && f.y <= 600 && f.r >= 0.7 && f.r <= 2.4 && f.alpha <= 0.6));
  assert.ok(newFlake(800, 600, true, rnd).y < 0, "a new one comes in above the frame");
  const before = flakes.map(f => f.y);
  flakes = stepFlakes(flakes, 0.1, 800, 600, true, rnd);
  assert.equal(flakes.length, 30);
  assert.ok(flakes.every((f, i) => f.y > before[i] || f.y < 0), "each fell, or came back at the top");
  for (let i = 0; i < 600; i++) flakes = stepFlakes(flakes, 0.1, 800, 600, true, rnd);
  assert.equal(flakes.length, 30, "while it snows, their number holds");
  for (let i = 0; i < 600 && flakes.length; i++) flakes = stepFlakes(flakes, 0.1, 800, 600, false, rnd);
  assert.equal(flakes.length, 0, "stopped: all down within a minute");
});
