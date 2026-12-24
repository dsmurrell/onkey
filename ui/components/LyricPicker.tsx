"use client";
// "Wrong lyrics?": choose which of LRCLIB's lyrics a song uses. LRCLIB often has several under one title (the
// record's own words, a remix, a mix in other languages), and OnKey's own choice among them can be the wrong one.
// The dialog lists the different versions, each with its names, length and first two lines to tell it by; the one
// in use is marked. A pick is kept for the song from then on (src-tauri/src/lyrics.rs `choose`); "Let OnKey choose"
// takes it back. A play under way shows the new words at once; a learned song lines them up with the singing on
// its next play, which the dialog says. Opened from a song's menu in the Library, its page, and beside the title on
// the Sing page.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { lyricVersions, lyricsPick, openLink, type LyricPick, type LyricVersion, type LyricVersions } from "@/lib/session";
import { clock } from "@/lib/music";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { useT } from "@/lib/i18n";

const LRCLIB = "https://lrclib.net";

export default function LyricPicker(props: { id: string; /** the song's title, under the heading */ name: string; onClose: () => void }) {
  // (one per song: asked about another song, it starts afresh, so a version listed for the song before can't be
  // sent as a pick for this one)
  return <Picker key={props.id} {...props} />;
}

function Picker({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [data, setData] = useState<LyricVersions | null>(null);
  const [busy, setBusy] = useState<number | "auto" | null>(null);
  const [said, setSaid] = useState<LyricPick | null>(null);
  useEffect(() => {
    let gone = false;
    // "unknown": the song isn't playing any more and isn't in the Library (a first play that ended, still being
    // learned; a song deleted meanwhile). There's nothing to choose for it now, so the dialog closes
    void lyricVersions(id).then(d => { if (gone) return; if (d.state === "unknown") onClose(); else setData(d); });
    return () => { gone = true; };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function pick(version: number | null) {
    if (busy !== null) return;
    setBusy(version ?? "auto");
    const r = await lyricsPick(id, version);
    if (r === "unknown") return onClose();      // (as above)
    // (the marks move to the version now in use)
    if (r === "shown" || r === "next_play") setData(await lyricVersions(id));
    setSaid(r);
    setBusy(null);
  }
  return <LyricChoices name={name} data={data} busy={busy} said={said} onPick={pick} onClose={onClose} />;
}

/** The dialog itself, given what to show (`data` null: still looking). */
export function LyricChoices({ name, data, busy, said, onPick, onClose }: {
  name: string; data: LyricVersions | null; busy: number | "auto" | null; said: LyricPick | null;
  /** a version's id, or null: let OnKey choose */
  onPick: (version: number | null) => void; onClose: () => void;
}) {
  const t = useT();
  const dialog = useDialogFocus(true);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const versions = data?.state === "ok" ? data.versions : [];
  const link = (c: React.ReactNode) => <button type="button" onClick={() => void openLink(LRCLIB)}
                                                className="underline decoration-ink-600 underline-offset-2 transition hover:text-ink-200">{c}</button>;
  // (over the whole page: opened from the Sing page's header, it would sit inside the header's own layer)
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-6" onClick={onClose}>
      <div role="dialog" ref={dialog} tabIndex={-1} aria-modal="true" aria-labelledby="lyric-picker-title" onClick={e => e.stopPropagation()}
           className="flex max-h-[85vh] w-full max-w-lg animate-rise flex-col rounded-3xl border border-white/10 bg-ink-900 p-6 text-left shadow-2xl outline-none">
        <h2 id="lyric-picker-title" className="text-lg font-semibold tracking-tight">{t("lyricPicker.title")}</h2>
        <p className="truncate text-sm text-ink-400">{name}</p>
        {data === null ? (
          <p role="status" className="mt-4 text-sm text-ink-300">{t("noLyrics.looking")}</p>
        ) : data.state !== "ok" ? (
          <p role="status" className="mt-4 text-sm text-ink-300">{t("noLyrics.notAnswering")}</p>
        ) : versions.length === 0 ? (
          <p className="mt-4 text-sm text-ink-300">{t("lyricPicker.none")}</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-300">{versions.length === 1 ? t("lyricPicker.onlyOne") : t("lyricPicker.about")}</p>
            <div role="radiogroup" aria-labelledby="lyric-picker-title" className="-mx-1 mt-3 flex min-h-0 flex-col gap-1.5 overflow-y-auto px-1 py-1">
              {versions.map(v => <Version key={v.id} v={v} busy={busy === v.id} disabled={busy !== null} onPick={() => onPick(v.id)} />)}
            </div>
          </>
        )}
        {said && (
          <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${said === "next_play" ? "bg-accent-500/12 text-accent-200" : "bg-white/6 text-ink-200"}`}>
            {said === "next_play" ? t("lyricPicker.nextPlay") : said === "shown" ? t("lyricPicker.shown") : t("noLyrics.notAnswering")}
          </p>
        )}
        <p className="mt-3 text-xs text-ink-400">{t.rich("lyricPicker.source", { link })}</p>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {data?.state === "ok" && data.chosen && (
            <button type="button" disabled={busy !== null} onClick={() => onPick(null)}
                    className="mr-auto rounded-xl bg-white/8 px-4 py-2 text-sm text-ink-100 transition hover:bg-white/12 disabled:opacity-50">
              {t("lyricPicker.letOnKeyChoose")}
            </button>
          )}
          <button type="button" data-autofocus onClick={onClose}
                  className="rounded-xl bg-accent-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-400">{t("lyricPicker.close")}</button>
        </div>
      </div>
    </div>, document.body);
}

/** One version: a row to pick it by, the one in use ticked. */
function Version({ v, busy, disabled, onPick }: { v: LyricVersion; busy: boolean; disabled: boolean; onPick: () => void }) {
  const t = useT();
  return (
    <button type="button" role="radio" aria-checked={v.current} disabled={disabled || v.current} onClick={onPick}
            className={`flex w-full shrink-0 items-start gap-3 rounded-2xl px-3 py-2.5 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-accent-400 ${
              v.current ? "bg-accent-500/15 ring-1 ring-accent-400/50" : "bg-white/4 hover:bg-white/8"} ${busy ? "shimmer" : ""} ${disabled && !v.current && !busy ? "opacity-60" : ""}`}>
      <span aria-hidden className={`mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${v.current ? "border-accent-400" : "border-ink-500"}`}>
        {v.current && <span className="h-2 w-2 rounded-full bg-accent-400" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 truncate text-sm font-medium text-ink-100">{v.title}</span>
          {v.duration > 0 && <span className="tabular shrink-0 text-xs text-ink-400">{clock(v.duration)}</span>}
          <span className="ml-auto flex shrink-0 gap-1.5">
            {v.current && <span className="rounded-full bg-accent-500/25 px-2 py-0.5 text-[11px] font-medium text-accent-200">{t("lyricPicker.current")}</span>}
            {v.auto && <span className="rounded-full bg-white/8 px-2 py-0.5 text-[11px] text-ink-300">{t("lyricPicker.auto")}</span>}
          </span>
        </span>
        <span className="block truncate text-xs text-ink-400">{[v.artist, v.album].filter(Boolean).join(" · ")}</span>
        {v.first.map((line, i) => <span key={i} className={`block truncate text-[13px] text-ink-300 ${i ? "mt-0.5" : "mt-1.5"}`}>{line}</span>)}
      </span>
    </button>
  );
}
