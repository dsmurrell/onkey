import assert from "node:assert/strict";
import test from "node:test";
import { otherAppRows } from "./otherApps.ts";

const app = (bundle, name, on, sounding) => ({ bundle, name, on, sounding });

test("the rows are the engine's list, in its order", () => {
  const now = [app("app.example.player", "Player", true, false), app("org.example.tunes", "Tunes", false, true)];
  assert.deepEqual(otherAppRows([], now), now);
  assert.deepEqual(otherAppRows(now, now), now);
});

test("an app shown on this visit stays listed once it stops playing or is turned off", () => {
  const shown = [app("app.example.player", "Player", true, true), app("org.example.tunes", "Tunes", false, true)];
  // Tunes stopped playing: still there, silent; Player turned off while silent: still there, off
  assert.deepEqual(otherAppRows(shown, [app("app.example.player", "Player", true, true)]),
                   [app("app.example.player", "Player", true, true), app("org.example.tunes", "Tunes", false, false)]);
  assert.deepEqual(otherAppRows(shown, []),
                   [app("app.example.player", "Player", false, false), app("org.example.tunes", "Tunes", false, false)]);
  // playing again: listed once, as the engine says
  assert.deepEqual(otherAppRows(otherAppRows(shown, []), [app("org.example.tunes", "Tunes", false, true)]),
                   [app("org.example.tunes", "Tunes", false, true), app("app.example.player", "Player", false, false)]);
});
