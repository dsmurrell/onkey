"use client";
import { useEffect, useRef } from "react";
import { Icon, ICONS } from "@/components/LiveBits";
import { live } from "@/lib/session";
import { barHeight, meterFill, meterGlide, musicFill, METER_BARS } from "@/lib/micMeter";


/** That the mic hears you, where no notes are shown (a first play, a blind take): a mic and five bars that rise
 *  with how loud you are, whatever the pitch. It takes the place of the white pitch line those plays had, which
 *  cut across the ribbon and had no notes to be read against. Its figure is the engine's `mic` (take.rs
 *  loudness_db): dB over the room's background.
 *
 *  Drawn by setting the bars' styles straight from a frame callback (no React render per frame), and only while
 *  something moves: a paused song or a silent room leaves nothing to draw.
 *
 *  `compact`: the bars alone, small, in the colour of where they sit (a "Learning now" tile's corner: this song is
 *  being heard). It moves even with reduced motion: still, it would say nothing.
 *
 *  `source`: what the bars follow. "mic" (the default): you. "music": the song as it's captured (the engine's
 *  `music`), for where OnKey is listening to the music and nobody need be singing (a song being learned). */
export default function MicMeter({ className = "", compact = false, source = "mic" }: { className?: string; compact?: boolean; source?: "mic" | "music" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const bars = Array.from(el.querySelectorAll<HTMLElement>("[data-bar]"));
    // the compact one always moves (a still "listening" icon says nothing); the full meter keeps reduced motion
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => !compact && still.matches;
    let raf = 0, shown = 0, drawn = -1;
    const tick = (perf: number) => {
      raf = 0;
      if (document.visibilityState !== "visible") return;          // shown again: woken
      const target = source === "music" ? musicFill(live.music, perf - live.musicAt, live.playing())
                                        : meterFill(live.mic, perf - live.micAt, live.playing());
      shown = meterGlide(shown, target);
      const moving = shown > 0 && !reduce();
      if (shown !== drawn || moving) {
        drawn = shown;
        bars.forEach((b, i) => {
          const shimmer = moving ? Math.sin(perf / 90 + i * 1.7) : 0;
          b.style.transform = `scaleY(${barHeight(shown, METER_BARS[i], shimmer).toFixed(3)})`;
        });
        el.style.opacity = (0.45 + 0.55 * Math.min(1, shown * 3)).toFixed(2);
      }
      if (live.playing() || shown !== target) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const offSession = live.subscribe(wake), offPlaying = live.onPlaying(wake);
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", wake);
    wake();
    return () => { cancelAnimationFrame(raf); offSession(); offPlaying(); document.removeEventListener("visibilitychange", wake); still.removeEventListener("change", wake); };
  }, [compact, source]);
  return (
    <div ref={ref} aria-hidden className={`flex w-fit items-center ${compact ? "" : "gap-2 text-ink-100"} ${className}`} style={{ opacity: 0.45 }}>
      {!compact && <Icon d={ICONS.mic} size={14} />}
      <span className={`flex items-center ${compact ? "h-3.5 gap-[2px]" : "h-4 gap-[3px]"}`}>
        {METER_BARS.map((_, i) => <span key={i} data-bar className={`block rounded-full bg-current ${compact ? "h-3.5 w-[2px]" : "h-4 w-[3px]"}`} style={{ transform: "scaleY(0.2)" }} />)}
      </span>
    </div>
  );
}
