"use client";
import { useRef } from "react";
import { learnStage, usePlayFraction, type LearnJob } from "@/lib/session";
import { holdProgress, learnActivity, learnProgress, saysPct, type Held } from "@/lib/learnProgress";
import MicMeter from "@/components/MicMeter";
import { useT } from "@/lib/i18n";

/** How far a song's learning has got: what it's doing and one thin bar (lib/learnProgress.ts). The bar fills its
 *  first 60% with the song as its first play plays, the rest with the learning after the play, and never goes
 *  backwards. It moves only when there's something new (the song's place once a second while it plays, the
 *  engine's reports after): nothing animates while nothing changes, and nothing slides with reduced motion. A song
 *  waiting to be learned behind another keeps its bar where it was, without a number. */
export default function LearnBar({ job, className = "", showPct = true }: { job: LearnJob; className?: string; showPct?: boolean }) {
  const { bar, pct, aria } = useLearnBar(job);
  return (
    <div className={className} {...aria}>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate text-ink-300">{learnStage(job)}</span>
        {showPct && pct != null && <span className="tabular text-ink-400">{pct}%</span>}
      </div>
      <LearnTrack bar={bar} />
    </div>
  );
}

/** What a learn's bar shows now: `bar`, how full it is (0..100; null: empty), `pct`, the number said with it (null
 *  when none is), and the progressbar's ARIA attributes, for the element that holds the words and the bar. For a
 *  place that lays the words and the bar out its own way (the Library's "Learning now" tiles). */
export function useLearnBar(job: LearnJob) {
  const t = useT();
  const play = usePlayFraction(job);
  const held = useRef<Held | null>(null);
  const bar = holdProgress(held.current, job.track_id, job.stage, learnProgress(job, play));
  held.current = { id: job.track_id, stage: job.stage, pct: bar };
  const pct = saysPct(job) ? bar : null;
  const aria = { role: "progressbar", "aria-label": t("learnBar.label", { name: job.name }), "aria-valuemin": 0, "aria-valuemax": 100,
                 "aria-valuenow": pct ?? undefined, "aria-valuetext": pct == null ? learnStage(job) : t("learnBar.valueText", { stage: learnStage(job), pct }) } as const;
  return { bar, pct, aria };
}

/** The thin bar itself. */
export function LearnTrack({ bar, className = "" }: { bar: number | null; className?: string }) {
  return (
    <div className={`h-1 overflow-hidden rounded-full bg-white/8 ${className}`}>
      {bar != null && bar > 0 && <div className="h-full rounded-full bg-accent-400 transition-[width] duration-500 ease-out motion-reduce:transition-none"
                                      style={{ width: `${Math.max(2, bar)}%` }} />}
    </div>
  );
}

/** A small icon for what a learning song is doing now (lib/learnProgress.ts learnActivity): the meter's bars
 *  (following the music) while its play is heard, a cog turning slowly while the learner works on it (a spinner read as stuck), nothing while it waits. Said as
 *  its stage ("Separating the singer"). It turns even with reduced motion: a still cog says nothing. */
export function LearnActivityIcon({ job, className = "" }: { job: LearnJob; className?: string }) {
  const activity = learnActivity(job.stage);
  if (!activity) return null;
  return (
    <span role="img" aria-label={learnStage(job)} title={learnStage(job)} className={`grid h-3.5 place-items-center text-accent-300 ${className}`}>
      {activity === "hearing" ? <MicMeter compact source="music" /> : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
             className="animate-spin [animation-duration:3.5s] [animation-timing-function:linear]">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )}
    </span>
  );
}
