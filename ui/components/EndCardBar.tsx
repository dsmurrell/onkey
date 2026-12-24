"use client";
import { usePathname, useRouter } from "next/navigation";
import { live, useSession } from "@/lib/session";
import { cardScore } from "@/lib/endCard";
import { useT } from "@/lib/i18n";

/** The end card, on every page but Sing: a slim bar saying the song you sang is over, with its score and a way to
 *  the card ("What's next?"). The window used to jump to the Sing page for the card, off whatever you were
 *  reading; left with nothing said, music paused for the card would just seem to have stopped. */
export default function EndCardBar() {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const { endCard, takes } = useSession();
  if (!endCard || /^\/(index\.html)?$/.test(path ?? "/")) return null;
  const sung = cardScore(takes, endCard.version);
  return (
    <div id="end-card-bar" role="status"
         className="in-[.mini]:hidden fixed bottom-3 left-1/2 z-40 flex max-w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-black/70 py-1 pl-4 pr-1 text-sm text-ink-100 shadow-lg backdrop-blur animate-rise">
      {sung.state === "done" && sung.score != null && <span className={`tabular font-bold ${sung.doubt ? "text-ink-400" : ""}`}>{sung.score}</span>}
      <span className="min-w-0 truncate text-ink-200">{endCard.track.name}</span>
      <button onClick={() => router.push("/")} className="shrink-0 rounded-full bg-accent-500 px-3 py-1 text-xs font-medium text-white transition hover:bg-accent-400">{t("endCard.title")}</button>
      <button onClick={() => live.dismissEndCard()} aria-label={t("voiceBreak.dismiss")} className="shrink-0 rounded-full px-1.5 py-1 text-ink-400 transition hover:text-white">×</button>
    </div>
  );
}
