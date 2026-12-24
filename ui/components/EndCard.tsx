"use client";
// The end card: you sang a learned song to its end and the music app moved on to the next one, which OnKey paused at
// its start (src-tauri/src/endcard.rs decides when; Settings' "At the end of a song you sang" turns it off). Or you
// finished its take (Finish now): the card shows at once, over the song as it plays on, with no next song until the
// song has played out. Your
// score (with your best and last time on the song, from History), and what's next, three ways: sing it again, the
// song the app moved on to (new to OnKey: an invitation to discover it; or learned already, with why, as the library's
// picks say it), and up to three songs from your library, each with why. One purple button, the default: the next
// song's, or with no next song, Sing it again's.
// It's a dialog, so the window's one-key shortcuts (Space, R, M, F: lib/keys.ts) leave the keys to it:
// R sings it again, Space plays the next song, 1-3 sing a suggestion, Esc closes it.
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Challenge from "@/components/Challenge";
import Cover from "@/components/Cover";
import Snow from "@/components/Snow";
import { Star, useSeasonal } from "@/components/Seasonal";
import { Icon, ICONS } from "@/components/LiveBits";
import { MaybeNotYou, doubtWhy } from "@/components/TakeTags";
import { counts } from "@/lib/counts";
import { cardScore, localNow, nextReason, sinceSung, songStanding, type EndCard as Card, type Suggestion } from "@/lib/endCard";
import { control, getLibrary, getTakes, live, playTrack, singAgainPrevious, takeIsMine, useSession, type LibrarySong, type TakeSummary, type Track } from "@/lib/session";
import { useT, type Translator } from "@/lib/i18n";

/** The seasonal look's stars by the score: from this score up (or on a new best). */
const GOOD_SCORE = 80;

export default function EndCard({ card }: { card: Card }) {
  const t = useT();
  const { takes, learning } = useSession();
  const seasonal = useSeasonal();
  // the choice taken (a track id, or "next"): its button says so, and the others wait
  const [going, setGoing] = useState<string | null>(null);
  const score = cardScore(takes, card.version);
  const suggestions = card.suggestions;
  // History and the Library, as their pages read them: for how this take stands on its song, and why the next song.
  // Read as the card goes up and again once the take is scored (it's in History then). Unread: those lines are left out
  // A take kept as "Maybe not you" (lib/counts.ts): the card says so and why, beside the score, and "It was me"
  // settles it here as on the take's page. Until then it has no standing on the song: no best, no line.
  const doubt = score.state === "done" ? score.doubt : null;
  const [mineErr, setMineErr] = useState(false);
  const itWasMe = async () => {
    if (score.state !== "done" || !score.report) return;
    setMineErr(false);
    // (the engine sends the session's takes again without the doubt: the card follows)
    if (!await takeIsMine(score.report).catch(() => false)) setMineErr(true);
  };
  const scored = score.state === "done" ? `${score.report ?? ""}${doubt ? " in doubt" : ""}` : null;
  const [past, setPast] = useState<{ takes: TakeSummary[]; library: LibrarySong[] } | null>(null);
  useEffect(() => {
    let on = true;
    void Promise.all([getTakes(), getLibrary().catch(() => [] as LibrarySong[])])
      .then(([takes, library]) => { if (on && Array.isArray(takes)) setPast({ takes, library: Array.isArray(library) ? library : [] }); }).catch(() => {});
    return () => { on = false; };
  }, [scored]);
  const standing = past && score.state === "done" ? songStanding(past.takes, card.track.id, score.report, score.score, !!doubt) : null;
  const newBest = standing?.kind === "best";
  // your plays of the song (History's count, this one included once scored): the link to its page
  const plays = past ? past.takes.filter(tk => tk.track.id === card.track.id && counts(tk)).length : 0;

  const sing = async (track: Track) => {
    if (going) return;
    setGoing(track.id);
    // (the Sing page shows it starting in its app at once; the card is done with)
    live.dismissEndCard();
    try { await playTrack(track.id, true, track.name); } catch {}
  };
  // Sing it again. With the next song waiting at its start, the music app's previous track is the song just sung,
  // and going back to it keeps the playlist (started by its id, it would play on its own); with no next song yet
  // (a take you finished, its song playing on; the app stopped at the song's end), the app is asked to start the
  // song over where it is: tried first
  const again = async () => {
    if (going) return;
    setGoing(card.track.id);
    if ((card.next?.paused || !card.next) && await singAgainPrevious(card.track.id)) return;     // (the engine takes the card down as it plays)
    setGoing(null);
    await sing(card.track);
  };
  const playNext = async () => {
    // a take finished while paused: the music app's next song, whatever it is
    if (!going && !card.next && card.skip) {
      setGoing("next");
      try { await control("next_play", "end card"); } catch {}
      setTimeout(() => setGoing(g => g === "next" ? null : g), 4000);
      return;
    }
    if (going || !card.next) return;
    // playing on already (an app OnKey doesn't control): nothing to start, the card just gets out of the way
    if (!card.next.paused) { live.dismissEndCard(); return; }
    // (the card stays until the song plays: the engine takes it down as its take starts)
    setGoing("next");
    try { await control("play", "end card"); } catch {}
    setTimeout(() => setGoing(g => g === "next" ? null : g), 4000);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as Element | null;
      // typing, or another dialog over this one (the control prompt, Report a problem): theirs
      // (and Challenge a friend's panel, open: Esc closes that, and its keys are its own)
      if (el?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])") || document.querySelectorAll("[role=dialog]").length > 1
          || document.querySelector("[data-challenge-open]")) return;
      const onButton = !!el?.closest?.("button, a, [role=link]");
      if (e.key === "Escape") live.dismissEndCard();
      else if (e.key === "r" || e.key === "R") void again();
      else if (e.code === "Space" && !onButton) { e.preventDefault(); void playNext(); }
      else if (["1", "2", "3"].includes(e.key) && suggestions?.[Number(e.key) - 1]) void sing(suggestions[Number(e.key) - 1].track);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const panel = "glass flex min-w-0 flex-col rounded-3xl p-5 md:flex-1 md:basis-0";
  const main = "flex w-full items-center justify-center gap-2 rounded-full bg-accent-500 px-4 py-2.5 text-sm font-medium text-white outline-none transition hover:bg-accent-400 focus-visible:ring-2 focus-visible:ring-accent-300 disabled:cursor-default disabled:opacity-60";
  const label = "text-[10px] font-medium uppercase tracking-[.14em]";
  const quiet = "flex items-center justify-center gap-2 self-start rounded-full border border-white/12 py-1.5 pr-2 pl-3.5 text-sm font-medium text-ink-100 outline-none transition hover:border-accent-400/50 hover:bg-accent-500/15 hover:text-white focus-visible:ring-2 focus-visible:ring-accent-400/60 disabled:cursor-default disabled:text-ink-400 disabled:hover:border-white/12 disabled:hover:bg-transparent";
  const next = card.next;
  // the one default: the next song's button; with none, Sing it again's
  const againMain = !next && !card.skip;
  // the middle panel, when it arrives after the card is up (Finish and score: the next song isn't known yet): the
  // other two make room for it (globals.css .panel-in) instead of jumping
  const middle = !!(next || card.skip);
  const middleAtFirst = useRef(middle);
  const [arrived, setArrived] = useState(false);
  const arriving = middle && !middleAtFirst.current && !arrived;
  const why = next?.learned && past ? nextReason(past.takes, past.library, next.track, localNow()) : null;
  return (
    <div role="dialog" aria-label={t("endCard.title")} className="absolute inset-0 bg-ink-950">
      {/* the seasonal look's snow, behind the card: once the take is scored, and never while a song is being learned */}
      {score.state !== "scoring" && !learning.length && <Snow />}
      <div className="absolute inset-0 overflow-y-auto p-6">
      <button onClick={() => live.dismissEndCard()} title={t("sing.notices.dismiss")} aria-label={t("sing.notices.dismiss")}
              className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full text-ink-300 outline-none transition hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-accent-400/60">
        <Icon d="M6 6l12 12M18 6L6 18" size={16} />
      </button>
      <div className="mx-auto flex min-h-full w-full max-w-5xl animate-rise flex-col justify-center">
        {/* the song just sung, and its score */}
        <div className="flex items-center justify-center gap-4">
          <Cover name={card.track.name} art={card.track.art} link={card.track.link} size={64} eager />
          <div className="min-w-0 max-w-md">
            <div className="line-clamp-2 text-lg leading-snug font-semibold tracking-tight" title={card.track.name}>{card.track.name}</div>
            <div className="truncate text-sm text-ink-400">{card.track.artist}</div>
          </div>
          <div className="ml-4 shrink-0 border-l border-white/8 pl-6 text-right">
            <div className={`${label} text-ink-400`}>{t("live.score.label")}</div>
            {score.state === "done" ? (
              <div className="flex items-baseline justify-end gap-3">
                <span className={`tabular relative text-5xl font-bold leading-none tracking-tight ${newBest ? "text-good" : doubt ? "text-ink-300" : ""}`}>
                  {/* the seasonal look: a good score (a new best, or GOOD_SCORE and up) gets two small gold stars */}
                  {seasonal && !doubt && (newBest || (score.score ?? 0) >= GOOD_SCORE) && (
                    <span aria-hidden className="pointer-events-none absolute -top-2.5 -left-5 animate-pop motion-reduce:animate-none">
                      <Star size={13} className="drop-shadow-[0_0_4px_rgba(246,220,170,.6)]" />
                      <Star size={7} className="absolute top-3.5 -left-1.5 opacity-70" />
                    </span>
                  )}
                  {score.score ?? "–"}
                </span>
                {score.report && <Link href={`/take?id=${encodeURIComponent(score.report)}`} className="text-sm text-accent-300 outline-none hover:text-white focus-visible:underline">{t("live.toast.view")}</Link>}
              </div>
            ) : score.state === "scoring" ? (
              <div className="flex items-baseline justify-end gap-3">
                <span className="tabular text-5xl font-bold leading-none tracking-tight text-ink-300">{score.live ?? "–"}</span>
                <span className="text-sm text-ink-400">{t("live.openTake.scoring")}</span>
              </div>
            ) : <div className="tabular text-5xl font-bold leading-none tracking-tight text-ink-400">–</div>}
            {/* the score in context: your best on the song before this, and last time (the parts there are) */}
            {standing && standing.kind !== "first" && (
              <div className="tabular mt-1.5 text-xs whitespace-nowrap text-ink-400">
                {newBest ? <span className="font-medium text-good">{t("endCard.score.newBest")}</span>
                  : standing.scores.length > 2 && t("endCard.score.best", { score: standing.best ?? 0 })}
                {(newBest || standing.scores.length > 2) && " · "}
                {t("endCard.score.last", { score: standing.last ?? 0 })}
              </div>
            )}
          </div>
        </div>

        {/* the moment a score is worth sending: Challenge a friend, as on the take's page (in green on a new best).
            Not for a take that may not be yours */}
        {score.state === "done" && score.score != null && !doubt && (
          <div className="mt-4 flex justify-center">
            <Challenge song={card.track.name} artist={card.track.artist} score={score.score} lead={newBest} centred />
          </div>
        )}

        {/* finished, and the song from your speakers drowned you out: no score, and why (the Sing page's hint, which
            may have gone by unread). Not while it's being scored, nor if it was scored after all */}
        {card.drowned && score.state === "none" && (
          <p role="status" className="mx-auto mt-4 w-full max-w-2xl rounded-xl bg-notice-fill/8 px-3 py-2 text-center text-sm text-ink-200">{t("sing.speakerHint.text")}</p>
        )}

        {doubt && (
          <div className="mx-auto mt-4 flex w-full max-w-2xl flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-notice-fill/8 px-3 py-2 text-sm text-ink-200">
            <MaybeNotYou doubt={doubt} className="shrink-0 px-2 py-0.5 text-xs" />
            <span className="min-w-0 flex-1 basis-64">{doubtWhy(t, doubt)} {t("take.doubt.note")}</span>
            {mineErr && <span role="alert" className="text-off">{t("take.doubt.mineFailed")}</span>}
            <button onClick={itWasMe} className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white outline-none transition hover:bg-white/16 focus-visible:ring-2 focus-visible:ring-accent-400/60">{t("take.doubt.mine")}</button>
          </div>
        )}

        <h2 className="mt-6 mb-2.5 text-center text-sm font-medium text-ink-200">{t("endCard.title")}</h2>
        <div className="@container flex flex-col gap-3 md:flex-row">
          {/* once more */}
          <section className={panel}>
            <div className={`${label} text-ink-400`}>{t("history.card.singAgain")}</div>
            {/* how you're doing on it: this take against your best, and (from two scores) its line, as History draws it */}
            {standing && (
              <p className="tabular mt-3 font-medium text-ink-100">
                {standing.kind === "first" ? t("endCard.again.first") : newBest ? t("endCard.again.best")
                  : t("endCard.again.standing", { score: standing.scores[standing.scores.length - 1], best: standing.best ?? 0 })}
              </p>
            )}
            <p className={`text-sm text-ink-300 ${standing ? "mt-1" : "mt-3"}`}>{t("endCard.again.sub")}</p>
            {standing && standing.scores.length >= 2 && <Scores pts={standing.scores} best={newBest} label={t("history.card.scores", { list: standing.scores.join(", ") })} />}
            <div className="min-h-4 flex-1" />
            <div className={againMain ? "" : "flex items-center justify-between gap-3"}>
              <button onClick={again} disabled={!!going} className={againMain ? main : quiet}>
                <Icon d={ICONS.restart} size={15} />{t("recent.sing")}<Key onAccent={againMain}>R</Key>
              </button>
              {/* the song's own page: its line, best and every play */}
              {plays > 0 && (
                <Link href={`/song?id=${encodeURIComponent(card.track.id)}`} title={t("library.card.playsTitle")}
                      className={`text-sm text-ink-400 underline-offset-2 transition hover:text-ink-100 hover:underline ${againMain ? "mt-2 block text-center" : ""}`}>
                  {t("library.card.plays", { count: plays })} ›
                </Link>
              )}
            </div>
          </section>

          {middle && <div className={`flex min-w-0 md:flex-1 md:basis-0 ${arriving ? "panel-in" : ""}`}
                          onAnimationEnd={e => { if (e.target === e.currentTarget) setArrived(true); }}>
          {/* the song the music app moved on to: something new to discover, or one learned already */}
          {next && (
            <section className={`${panel} border-accent-400/30 bg-[linear-gradient(180deg,rgba(124,108,246,.12),transparent_70%)]`}>
              <div className={`${label} text-accent-300`}>{next.learned ? t("endCard.upNext.title") : t("endCard.discover.title")}</div>
              <div className="mt-3 flex items-center gap-3">
                <Cover name={next.track.name} art={next.track.art} link={next.track.link} size={56} eager />
                <div className="min-w-0">
                  <div className="line-clamp-2 leading-snug font-medium text-ink-100" title={next.track.name}>{next.track.name}</div>
                  <div className="truncate text-sm text-ink-400" title={next.track.artist}>{next.track.artist}</div>
                </div>
              </div>
              <p className="mt-3 text-sm text-ink-300">{!next.learned ? t("endCard.discover.sub") : why ? reason(t, why) : t("endCard.upNext.sub")}</p>
              <div className="min-h-4 flex-1" />
              <button onClick={playNext} disabled={!!going}
                      className={main}>
                {next.paused && <Icon d={ICONS.play} filled size={14} />}
                {going === "next" ? t("recent.starting") : !next.paused ? t("endCard.discover.playing") : next.learned ? t("recent.sing") : t("endCard.discover.button")}
                <Key onAccent>{t("settings.shortcuts.space")}</Key>
              </button>
            </section>
          )}

          {/* finished while paused: no next song to show yet, so the music app's next one, unseen */}
          {!next && card.skip && (
            <section className={`${panel} border-accent-400/30 bg-[linear-gradient(180deg,rgba(124,108,246,.12),transparent_70%)]`}>
              <div className={`${label} text-accent-300`}>{t("endCard.discover.title")}</div>
              <p className="mt-3 text-sm text-ink-300">{t("endCard.skip.sub", { app: card.skip.app })}</p>
              <div className="min-h-4 flex-1" />
              <button onClick={playNext} disabled={!!going}
                      className={main}>
                <Icon d={ICONS.next} size={15} />
                {going === "next" ? t("recent.starting") : t("endCard.skip.button", { app: card.skip.app })}
                <Key onAccent>{t("settings.shortcuts.space")}</Key>
              </button>
            </section>
          )}
          </div>}

          {/* from the library */}
          <section className={panel}>
            <div className={`${label} text-ink-400`}>{t("endCard.library.title")}</div>
            {suggestions == null ? (
              <div className="mt-3 space-y-2" aria-hidden>{[0, 1, 2].map(i => <div key={i} className="shimmer h-12 rounded-2xl bg-white/4" />)}</div>
            ) : suggestions.length === 0 ? (
              <p className="mt-3 text-sm text-ink-400">{t("endCard.library.none")}</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {suggestions.map((s, i) => (
                  <li key={s.track.id} className="flex items-center gap-3 py-1.5">
                    <Cover name={s.track.name} art={s.track.art} link={s.track.link} size={40} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium text-ink-100" title={s.track.name}>{s.track.name}</span>
                      <span className="text-xs leading-snug text-ink-400">{reason(t, s)}</span>
                    </span>
                    <button onClick={() => sing(s.track)} disabled={!!going} title={t("recent.singNamed", { name: s.track.name })}
                            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/6 py-1.5 pr-1.5 pl-3 text-xs font-medium text-ink-100 outline-none transition hover:bg-accent-500/25 hover:text-white focus-visible:ring-2 focus-visible:ring-accent-400/60 disabled:cursor-default disabled:text-ink-400 disabled:hover:bg-white/6">
                      {t("recent.sing")}<Key>{i + 1}</Key>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      </div>
    </div>
  );
}

/** Why a song is suggested, in words: "You scored 62 last time", "Not sung for 2 weeks"… */
function reason(t: Translator, s: Suggestion): string {
  if (s.reason === "practise" && s.score != null) return t("endCard.library.practise", { score: s.score });
  if (s.reason === "while" && s.days != null) {
    const { unit, n } = sinceSung(s.days);
    return unit === "days" ? t("endCard.library.days", { count: n }) : unit === "weeks" ? t("endCard.library.weeks", { count: n }) : t("endCard.library.months", { count: n });
  }
  if (s.reason === "never") return t("endCard.library.never");
  return t("endCard.library.favourite");
}

/** Your scores on the song, oldest to this one, as a small line (as History's song cards draw one, but across the
 *  scores' own span, 20 points at least, so a few points' change shows); the dot is this take, green when it's your best. */
function Scores({ pts, best, label }: { pts: number[]; best: boolean; label: string }) {
  const H = 34;
  const mid = (Math.max(...pts) + Math.min(...pts)) / 2, span = Math.max(20, Math.max(...pts) - Math.min(...pts));
  const sx = (i: number) => (i / (pts.length - 1)) * 100, sy = (v: number) => 4 + (0.5 - (v - mid) / span) * (H - 8);
  return (
    <div className="relative mx-1 mt-4 h-[34px] text-accent-400" role="img" aria-label={label}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden>
        <path d={pts.map((v, i) => `${i ? "L" : "M"}${sx(i)},${sy(v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2}
              strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className={`absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ${best ? "bg-good" : "bg-accent-400"}`}
            style={{ left: "100%", top: sy(pts[pts.length - 1]) }} />
    </div>
  );
}

/** A key's name beside the button it presses. */
function Key({ children, onAccent = false }: { children: React.ReactNode; onAccent?: boolean }) {
  return (
    <kbd aria-hidden className={`rounded-md border px-1.5 py-0.5 font-sans text-[10px] leading-none font-normal ${
      onAccent ? "border-white/25 bg-white/10 text-white/80" : "border-white/10 bg-white/5 text-ink-300"}`}>{children}</kbd>
  );
}
