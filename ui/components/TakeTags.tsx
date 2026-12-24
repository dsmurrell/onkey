import type { TakeSummary } from "@/lib/session";
import { useT, type Translator } from "@/lib/i18n";

/** A tag for the takes that aren't like the rest: the first play (sung while the song was learned), or sung blind;
 *  and "Maybe not you" for one kept in doubt. Nothing for the usual take. */
export default function TakeTags({ t: tk }: { t: Pick<TakeSummary, "mode" | "blind" | "doubt"> }) {
  const t = useT();
  const tag = tk.mode === "learn" ? t("takeTags.firstPlay") : tk.blind ? t("takeTags.blind") : null;
  return <>
    {tag && <span className="rounded-full bg-white/6 px-1.5 py-px text-[10px] font-medium text-ink-300">{tag}</span>}
    <MaybeNotYou doubt={tk.doubt} />
  </>;
}

/** "Maybe not you": a take kept in doubt (lib/counts.ts), with why on hover. Nothing for any other take. */
export function MaybeNotYou({ doubt, className = "px-1.5 py-px text-[10px]" }: { doubt?: TakeSummary["doubt"]; className?: string }) {
  const t = useT();
  return doubt ? <span title={doubtWhy(t, doubt)} className={`rounded-full bg-notice-fill/12 font-medium text-notice ${className}`}>{t("takeTags.maybeNotYou")}</span> : null;
}

/** Why a take may not be you, in a line. */
export const doubtWhy = (t: Translator, doubt: NonNullable<TakeSummary["doubt"]>) => doubt === "speaker" ? t("takeTags.speaker") : t("takeTags.talk");

/** A table row's bin: shown on hover, or while anything in the row has keyboard focus (so Tab still reaches it),
 *  and while it asks "Delete?" (two buttons). The row needs the `group` class. */
export const BIN = "opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 has-[button~button]:opacity-100";
