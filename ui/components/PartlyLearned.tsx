"use client";
// "Learned with gaps": a small amber mark on a ready song that learned badly (src-tauri/src/quality.rs). On the Sing
// page it sits beside the title and opens one short reason with "Learn again"; on a Library card it's the icon
// alone. Good songs show nothing. Esc, a click elsewhere or tabbing away closes the reason.
import { useEffect, useRef, useState } from "react";
import { FloatingMenu } from "@/components/Dropdown";
import { partlyReason, type Quality } from "@/lib/learnQuality";
import { useT } from "@/lib/i18n";

/** A circle half filled: learned in part. */
export function PartlyIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden className="shrink-0">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
    </svg>
  );
}

/** The Library card's mark: the icon, with "Learned with gaps" as its title. */
export function PartlyMark() {
  const t = useT();
  return <span className="inline-flex items-center text-close" title={t("partlyLearned.mark")} aria-label={t("partlyLearned.mark")} role="img"><PartlyIcon /></span>;
}

/** The Sing page's mark, beside the title: opens the reason and "Learn again" (`onLearnAgain`). */
export default function PartlyLearned({ quality, onLearnAgain }: { quality: Quality | null | undefined; onLearnAgain: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const why = quality ? partlyReason(quality) : { kind: "notes" as const };
  const line = why.kind === "version" ? t("partlyLearned.version")
    : why.kind === "unheard" ? t("partlyLearned.unheard", { count: why.lines })
    : t("partlyLearned.notes");
  return (
    <span ref={box} className="relative"
          onBlur={e => { const to = e.relatedTarget as Node | null; if (to && !box.current?.contains(to) && !panel.current?.contains(to)) setOpen(false); }}>
      <button ref={button} type="button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(o => !o)}
              className="flex items-center gap-1 whitespace-nowrap rounded-full bg-close/12 px-2 py-0.5 text-[11px] font-medium text-close outline-none transition hover:bg-close/20 focus-visible:ring-2 focus-visible:ring-close/60">
        <PartlyIcon size={11} />{t("partlyLearned.mark")}
      </button>
      {/* over the whole page (FloatingMenu): inside the header it opened behind the lane */}
      {open && (
        <FloatingMenu anchor={button} inside={panel} onClose={() => setOpen(false)} role="dialog" aria-label={t("partlyLearned.mark")}
                      className="w-64 rounded-2xl border border-white/10 bg-ink-900/98 p-3 text-left shadow-xl shadow-black/50">
          <p className="text-sm text-ink-200">{line}</p>
          <button type="button" autoFocus onClick={() => { setOpen(false); onLearnAgain(); }}
                  className="mt-2.5 rounded-xl bg-white/8 px-3 py-1.5 text-xs font-medium text-white outline-none transition hover:bg-white/12 focus-visible:ring-2 focus-visible:ring-accent-400">
            {t("partlyLearned.learnAgain")}</button>
        </FloatingMenu>
      )}
    </span>
  );
}
