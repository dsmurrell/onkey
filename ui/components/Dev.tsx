"use client";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { inApp, setEchoCancel } from "@/lib/session";

/** Whether this is a development build started by `./run` (ONKEY_DEV_TOOLS), never a release. Tools nobody sees
 *  (DevDrive, for coding agents) need only this; the ones in the window also wait for the dev dot. */
let known: boolean | null = null;
export function useDevBuild(): boolean {
  const [on, setOn] = useState(known ?? false);
  useEffect(() => {
    if (known !== null || !inApp()) return;
    invoke<boolean>("dev_tools").then(v => { known = v; setOn(v); }).catch(() => { known = false; });
  }, []);
  return on;
}

/** The dev dot by the logo (DevTag) shows or hides the tools: hidden by default, so the dev app looks like a release
 *  apart from the dot. Kept in this window's storage; every open tool follows a change. */
const SHOWN_KEY = "onkey.devTools.shown";
const SHOWN_EVENT = "onkey-dev-tools-shown";
const readShown = () => { try { return localStorage.getItem(SHOWN_KEY) === "1"; } catch { return false; } };
export function setDevToolsShown(on: boolean) {
  try { localStorage.setItem(SHOWN_KEY, on ? "1" : "0"); } catch { /* storage refused: shown for this page only */ }
  window.dispatchEvent(new CustomEvent(SHOWN_EVENT, { detail: on }));
}
export function useDevToolsShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(readShown());
    const on = (e: Event) => setShown(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener(SHOWN_EVENT, on);
    return () => window.removeEventListener(SHOWN_EVENT, on);
  }, []);
  return shown;
}

/** Development tools in the window: a development build with the dev dot on. Each is marked in purple
 *  (dashed, "dev") so it's never mistaken for the app itself. */
export function useDevTools(): boolean {
  const build = useDevBuild();
  const shown = useDevToolsShown();
  return build && shown;
}

/** The dev dot beside the logo: there in every development build, so it can't be taken for a release, and the one
 *  switch for the purple tools (a ring while they're hidden, filled purple while they show). */
export function DevTag() {
  const build = useDevBuild();
  const shown = useDevToolsShown();
  if (!build) return null;
  return (
    <button onClick={() => setDevToolsShown(!shown)} aria-pressed={shown}
            title={shown ? "Development build: dev tools shown (click to hide)" : "Development build: dev tools hidden (click to show)"}
            className="grid h-5 w-5 place-items-center rounded-full transition hover:bg-white/8">
      <span className={`h-2 w-2 rounded-full transition ${shown ? "bg-fuchsia-400 shadow-[0_0_6px] shadow-fuchsia-400/70" : "border border-fuchsia-300/60"}`} />
    </button>
  );
}

/** Development tools: the ear (src-tauri/src/ear.rs) measures the gap heard between the song and the voice while
 *  "Play with the song" plays this take (`on`), from what the music app and the window output; off, its summary. */
export async function devEar(take: string, on: boolean) {
  if (inApp()) await invoke("dev_ear", { take, on }).catch(() => {});
}

/** A take's link, for pinpointing it to Claude: onkey://take/<take id>?t=<s into the take>&song=<s into the song>,
 *  or, for the play under way, onkey://live/<engine version>?song=<s into the song>&track=<id>&at=<local time>.
 *  Paste it to a coding agent or into a bug report to point at the exact moment. */
export function takeLink(kind: "take" | "live", id: string | number, params: Record<string, string | number | null | undefined>): string {
  const q = Object.entries(params).filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}=${typeof v === "number" ? v.toFixed(1) : encodeURIComponent(v as string)}`).join("&");
  return `onkey://${kind}/${encodeURIComponent(String(id))}${q ? `?${q}` : ""}`;
}

/** The local time now, as the app's log writes it (2026-10-20T09:14:42). */
export const logTime = () => {
  const d = new Date(), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

/** A development tool's button: purple, dashed, labelled "dev". `run` returns the text to copy (or null). */
export function DevCopy({ label, text }: { label: string; text: () => string | null | Promise<string | null> }) {
  const on = useDevTools();
  const [done, setDone] = useState<"" | "copied" | "failed">("");
  if (!on) return null;
  return (
    <button
      onClick={async () => {
        const t = await text();
        const ok = t != null && await invoke<boolean>("dev_copy", { text: t }).catch(() => false);
        setDone(ok ? "copied" : "failed");
        setTimeout(() => setDone(""), 1500);
      }}
      title="Development tool (not in releases)"
      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-fuchsia-400/70 bg-fuchsia-500/10 px-2.5 py-1 text-xs text-fuchsia-200 transition hover:bg-fuchsia-500/20">
      <span className="rounded bg-fuchsia-500/30 px-1 text-[10px] font-semibold uppercase tracking-wide text-fuchsia-100">dev</span>
      {done === "copied" ? "Copied" : done === "failed" ? "Couldn’t copy" : label}
    </button>
  );
}


/** Development tool: echo cancelling off, to test with the song itself playing from speakers (its singer stands in
 *  for you). For anyone singing it is always on: off, the app takes the song for your voice (on recorded takes,
 *  music alone drew a pitch line a third of the time). It was a switch on the Sing page until 20 Nov 2026. The
 *  engine starts every launch with it on (lib.rs: Shared.echo_cancel), so it can't be left off by accident.
 *  `on`: the engine's status (undefined until it has said). */
export function DevEchoCancel({ on }: { on: boolean | undefined }) {
  const dev = useDevTools();
  if (!dev || on == null) return null;
  return (
    <button onClick={() => setEchoCancel(!on)} title="Development tool (not in releases): off, the song from speakers is heard as your voice"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed border-fuchsia-400/70 bg-fuchsia-500/10 px-2.5 py-1 text-xs text-fuchsia-200 transition hover:bg-fuchsia-500/20">
      <span className="rounded bg-fuchsia-500/30 px-1 text-[10px] font-semibold uppercase tracking-wide text-fuchsia-100">dev</span>
      Echo cancel {on ? "on" : "off"}
    </button>
  );
}
