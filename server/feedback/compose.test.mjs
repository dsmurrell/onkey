import { test } from "node:test";
import assert from "node:assert/strict";
import { check, mime, sizeWithoutReport, subject, text } from "./compose.js";

const base = { version: "0.3.1", os: "macos", os_version: "15.5", language: "es", from: "take" };

test("a thumb or words, nothing else unknown", () => {
  assert.equal(check({ ...base, mood: null, text: "  " }).ok, false);
  assert.equal(check({ ...base, mood: "sideways" }).ok, false);
  assert.equal(check({ ...base, mood: "up" }).ok, true);
  assert.equal(check({ ...base, text: "x".repeat(4001) }).ok, false);
  assert.equal(check(null).ok, false);
});

test("a reply address only when it looks like one; no header can be split", () => {
  assert.equal(check({ ...base, mood: "up", email: "a@b.co" }).f.email, "a@b.co");
  assert.equal(check({ ...base, mood: "up", email: "nope" }).f.email, "");
  const f = check({ ...base, mood: "up", email: "a@b.co\r\nBcc: x@y.z", version: "1\r\nX: y" }).f;
  assert.equal(f.email, "");
  const m = mime(f, "feedback@singonkey.app", "me@example.com", "id1");
  const head = m.split("\r\n\r\n")[0];
  assert.ok(!/^Bcc:/m.test(head) && !/^X:/m.test(head));
});

test("the subject and text say what came", () => {
  const f = check({ ...base, mood: "down", text: "lyrics late", email: "a@b.co" }).f;
  assert.equal(subject(f), "OnKey feedback: 👎 (macos 15.5, 0.3.1, es)");
  const t = text(f, new Date("2026-11-03T12:00:00Z"));
  assert.match(t, /lyrics late/);
  assert.match(t, /Reply to: a@b.co/);
  assert.match(t, /the card on a take's page/);
  assert.match(text(check({ ...base, mood: "up", from: "bar" }).f), /the top bar's speech bubble/);
  assert.match(text(check({ ...base, mood: "up", from: "elsewhere" }).f), /Settings → Send feedback/);
  const m = mime(f, "feedback@singonkey.app", "me@example.com", "id1", new Date("2026-11-03T12:00:00Z"));
  assert.match(m, /^Reply-To: <a@b.co>$/m);
  const body = m.split("\r\n\r\n")[1].replace(/\r\n/g, "");
  assert.match(Buffer.from(body, "base64").toString("utf8"), /lyrics late/);
});

test("a problem report goes as a zip attached, and only base64 is taken for one", () => {
  const zip = Buffer.from("PK\u0003\u0004 a zip that is long enough to need a second line of base64 when it is written out").toString("base64").replace(/.{76}/g, "$&\r\n");
  const f = check({ ...base, mood: "down", text: "it froze", report: zip }).f;
  const when = new Date("2026-12-09T12:00:00Z");
  assert.match(text(f, when), /Problem report attached: onkey-report\.zip \(0 KB\)/);
  const m = mime(f, "feedback@singonkey.app", "me@example.com", "id1", when);
  const edge = /boundary="([^"]+)"/.exec(m)[1];
  const parts = m.split(`--${edge}`);
  assert.equal(parts.length, 4);
  assert.equal(parts[3], "--\r\n");
  assert.match(Buffer.from(parts[1].split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("utf8"), /it froze/);
  assert.match(parts[2], /Content-Disposition: attachment; filename="onkey-report\.zip"/);
  assert.match(Buffer.from(parts[2].split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("latin1"), /^PK\u0003\u0004 a zip/);
  // without one, the email is what it always was: one plain-text part
  assert.doesNotMatch(mime(check({ ...base, mood: "down" }).f, "feedback@singonkey.app", "me@example.com", "id2", when), /multipart|onkey-report/);
  assert.equal(check({ ...base, mood: "down", report: "Content-Type: text/html\r\n\r\n<b>" }).ok, false);
  assert.equal(check({ ...base, mood: "down", report: 5 }).ok, false);
  assert.equal(check({ ...base, mood: "down", report: "A".repeat(3 * 1024 * 1024 + 1) }).ok, false);
  assert.match(text(check({ ...base, mood: "down", report_too_big: true }).f, when), /too big to attach/);
});

test("the 16 KB limit is on the feedback, not on its report", () => {
  const report = ("A".repeat(76) + "\r\n").repeat(12000);
  const body = { ...base, mood: "down", text: "x".repeat(4000), report };
  assert.ok(JSON.stringify(body).length - report.length > 16 * 1024, "the line ends, escaped, are over 16 KB by themselves");
  assert.ok(sizeWithoutReport(body) < 5000);
  assert.ok(sizeWithoutReport({ ...base, text: "x".repeat(20000) }) > 16 * 1024);
  assert.equal(sizeWithoutReport(null), 4);
});
