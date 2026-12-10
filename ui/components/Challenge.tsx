"use client";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { inApp } from "@/lib/session";
import { challengeLink, challengeParts, MAX } from "@/lib/challenge";
import { useT } from "@/lib/i18n";

const NAME_KEY = "onkey.challengeName";

/** "Challenge a friend": copies a link to singonkey.app that says "<name> scored 78 on <song>. Can you beat it?".
 *  The link holds only the title, artist, score and the name typed (lib/challenge.ts), and it's shown before it's
 *  copied. Self-contained: a button with its own small panel under it. `lead`: the button in the accent colour
 *  (the end card's, on a new best: the moment worth sending). `centred`: the panel under the button's middle (the end
 *  card's button is in the middle of the page), not hung from its right edge. */
export default function Challenge({ song, artist, score, lead = false, centred = false }: { song: string; artist: string; score: number; lead?: boolean; centred?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [done, setDone] = useState<"" | "copied" | "failed">("");
  const box = useRef<HTMLSpanElement>(null);
  // the name typed last time (this Mac only)
  useEffect(() => { try { setName(localStorage.getItem(NAME_KEY) ?? ""); } catch {} }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", esc);
    window.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", esc); window.removeEventListener("pointerdown", away); };
  }, [open]);

  // the app's signature of what the link says (lib/challenge.ts): asked for again whenever the name typed changes
  const sign = () => inApp() ? invoke<string>("sign_challenge", { ...challengeParts(song, artist, score, name) }).catch(() => "") : Promise.resolve("");
  const [sig, setSig] = useState({ name: "", sig: "" });
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void sign().then(s => { if (alive) setSig({ name, sig: s }); });
    return () => { alive = false; };
  }, [open, song, artist, score, name]);   // eslint-disable-line react-hooks/exhaustive-deps
  const link = challengeLink(song, artist, score, name, sig.name === name ? sig.sig : "");
  const copy = async () => {
    try { localStorage.setItem(NAME_KEY, name.trim()); } catch {}
    // (signed afresh: the one shown may still be for the name before the last key pressed)
    const link = challengeLink(song, artist, score, name, await sign());
    let ok = false;
    if (inApp()) ok = await invoke<boolean>("copy_challenge", { link }).catch(() => false);
    else ok = await navigator.clipboard?.writeText(link).then(() => true, () => false) ?? false;
    setDone(ok ? "copied" : "failed");
    setTimeout(() => setDone(""), 2500);
  };

  return (
    <span ref={box} className="relative">
      <button onClick={() => { setOpen(v => !v); setDone(""); }} aria-expanded={open}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-accent-400/60 ${
                lead ? "bg-good/15 text-good hover:bg-good/25" : "bg-white/6 text-ink-100 hover:bg-white/10"}`}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8 21h8" /><path d="M12 17v4" /><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3" /><path d="M7 5H4v2a3 3 0 0 0 3 3" />
        </svg>
        {t("challenge.button")}
      </button>
      {open && (
        <div data-challenge-open className={`absolute top-full z-20 mt-3 w-[22rem] animate-rise rounded-2xl border border-white/12 bg-ink-900 p-5 text-left text-sm shadow-[0_24px_60px_-12px_rgba(0,0,0,.8)] ${
               centred ? "left-1/2 -ml-[11rem]" : "right-0"}`}>
          <p className="text-ink-100">{t.rich("challenge.says", { score: Math.round(score), song, b: c => <b className="tabular">{c}</b> })}</p>
          <label className="mt-4 block text-xs text-ink-400">
            {t("challenge.nameLabel")}
            <input value={name} maxLength={MAX.name} onChange={e => setName(e.target.value)} placeholder={t("challenge.namePlaceholder")}
                   onKeyDown={e => { if (e.key === "Enter") void copy(); }}
                   className="mt-1.5 block w-full rounded-xl bg-white/6 px-3 py-2 text-sm text-ink-100 outline-none ring-1 ring-white/8 placeholder:text-ink-400 focus:bg-white/10 focus:ring-accent-400/50" />
          </label>
          <button onClick={() => void copy()}
                  className="mt-3 w-full rounded-xl bg-accent-500 px-4 py-2 font-medium text-white shadow-lg shadow-accent-600/25 transition hover:bg-accent-400">
            {done === "copied" ? t("challenge.copied") : done === "failed" ? t("challenge.failed") : t("challenge.copy")}
          </button>
          {/* what the link holds, and the link itself to read (whole on hover, and it can be selected) */}
          <div className="mt-4 border-t border-white/8 pt-3">
            <p className="text-xs leading-snug text-ink-400">{name.trim() ? t("challenge.holdsNamed") : t("challenge.holds")}</p>
            <p title={link} className="mt-2 select-all truncate rounded-lg bg-white/4 px-2.5 py-1.5 font-mono text-[10.5px] text-ink-400">{link.replace(/^https:\/\//, "")}</p>
          </div>
        </div>
      )}
    </span>
  );
}
