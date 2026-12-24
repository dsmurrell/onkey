import test from "node:test";
import assert from "node:assert/strict";
import { PLAY_SHARE, holdProgress, learnActivity, learnProgress, playFraction, saysPct } from "./learnProgress.ts";

const job = (stage, fraction = null) => ({ stage, fraction });

test("the first play fills the bar's first part with the song's progress", () => {
  assert.equal(learnProgress(job("playing"), 0), 0);
  assert.equal(learnProgress(job("playing"), 0.5), PLAY_SHARE / 2);
  assert.equal(learnProgress(job("playing"), 1), PLAY_SHARE);
  assert.equal(learnProgress(job("playing"), 1.4), PLAY_SHARE);      // played past its stated length
  assert.equal(learnProgress(job("playing"), -0.1), 0);
  assert.equal(learnProgress(job("playing"), NaN), 0);
});

test("the learning after the play fills the rest: its % × 0.4 + 60", () => {
  assert.equal(learnProgress(job("waiting", 0)), 60);
  assert.equal(learnProgress(job("separating", 0.42)), 76);          // 42% → 76%
  assert.equal(learnProgress(job("bars", 0.62)), 84);
  assert.equal(learnProgress(job("saving", 1)), 100);
  assert.equal(learnProgress(job("saving", 1.2)), 100);
});

test("no percentage where there's nothing to go by", () => {
  assert.equal(learnProgress(job("playing")), null);                 // the place in the song isn't known here
  assert.equal(learnProgress(job("waiting")), null);                 // a take still being learned, no learner yet
  assert.equal(learnProgress(job("scoring")), null);
});

test("a song waiting behind another keeps its bar, without a number", () => {
  assert.equal(learnProgress(job("queued", 0)), 60);
  assert.equal(saysPct(job("queued", 0)), false);
  assert.equal(saysPct(job("separating", 0.1)), true);
  assert.equal(saysPct(job("playing")), true);
});

test("how far along the song a play is", () => {
  assert.equal(playFraction(50, 200), 0.25);
  assert.equal(playFraction(-3, 200), 0);
  assert.equal(playFraction(250, 200), 1);
  assert.equal(playFraction(50, 0), 0);                              // no length known
});

test("never decreases, through the play and every stage after it", () => {
  const steps = [];
  for (let p = 0; p <= 1.0001; p += 0.01) steps.push([job("playing"), p]);
  for (const [stage, from, to] of [["waiting", 0, 0], ["queued", 0, 0], ["separating", 0, 0.5], ["paused", 0.5, 0.5],
                                   ["pitch", 0.5, 0.6], ["words", 0.6, 0.8], ["bars", 0.8, 0.9], ["notes", 0.9, 0.97], ["saving", 0.97, 1]])
    for (let i = 0; i <= 10; i++) steps.push([job(stage, from + (to - from) * i / 10), null]);
  let last = -1;
  for (const [j, play] of steps) {
    const pct = learnProgress(j, play);
    assert.ok(pct != null && pct >= last, `${j.stage} ${j.fraction} ${play}: ${pct} after ${last}`);
    last = pct;
  }
  assert.equal(last, 100);
  // the stage change itself: the end of the play is where the learning starts
  assert.ok(learnProgress(job("waiting", 0)) >= learnProgress(job("playing"), 1));
  // and a play stopped early only jumps forward
  assert.ok(learnProgress(job("waiting", 0)) >= learnProgress(job("playing"), 0.3));
});

test("the bar holds what it showed: a step back in the song, or a moment with nothing to say", () => {
  const at = (stage, pct) => ({ id: "a", stage, pct });
  assert.equal(holdProgress(null, "a", "playing", 12), 12);
  assert.equal(holdProgress(at("playing", 30), "a", "playing", 24), 30);      // seeked back
  assert.equal(holdProgress(at("playing", 30), "a", "playing", 31), 31);
  assert.equal(holdProgress(at("playing", 45), "a", "waiting", null), 45);    // the play ended, no learner yet
  assert.equal(holdProgress(at("playing", 45), "a", "waiting", 60), 60);
  assert.equal(holdProgress(at("bars", 84), "a", "bars", 83), 84);
  assert.equal(holdProgress(at("bars", 84), "b", "playing", 3), 3);           // another song
  assert.equal(holdProgress(at("bars", 84), "a", "playing", 3), 3);           // learned afresh: a new first play
  assert.equal(holdProgress(at("waiting", null), "a", "waiting", null), null);
});

test("the icon beside a learning song: bars while its play is heard, a spinner while it's worked on, none while it waits", () => {
  assert.equal(learnActivity("playing"), "hearing");
  for (const stage of ["separating", "pitch", "scoring", "words", "bars", "notes", "saving"]) assert.equal(learnActivity(stage), "working", stage);
  for (const stage of ["waiting", "queued", "paused"]) assert.equal(learnActivity(stage), null, stage);
  assert.equal(learnActivity("something-new"), "working");           // a stage it doesn't know: "Learning"
});
