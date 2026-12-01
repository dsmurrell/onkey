"use client";
import { useEffect, useRef } from "react";
import { Icon, ICONS } from "@/components/LiveBits";
import { live } from "@/lib/session";
import { barHeight, meterFill, meterGlide, METER_BARS } from "@/lib/micMeter";

/** That the mic hears you, where no notes are shown (a first play, a blind take): a mic and five bars that rise
 *  with how loud you are, whatever the pitch. It takes the place of the white pitch line those plays had, which
 *  cut across the ribbon and had no notes to be read against. Its figure is the engine's `mic` (take.rs
 *  loudness_db): dB over the room's background.
 *
 *  Drawn by setting the bars' styles straight from a frame callback (no React render per frame), and only while
 *  something moves: a paused song or a silent room leaves nothing to draw. */
export default function MicMeter({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const bars = Array.from(el.querySelectorAll<HTMLElement>("[data-bar]"));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, shown = 0, drawn = -1;
    const tick = (perf: number) => {
      raf = 0;
      if (document.visibilityState !== "visible") return;          // shown again: woken
      const target = meterFill(live.mic, perf - live.micAt, live.playing());
      shown = meterGlide(shown, target);
      const moving = shown > 0 && !still.matches;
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
    wake();
    return () => { cancelAnimationFrame(raf); offSession(); offPlaying(); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return (
    <div ref={ref} aria-hidden className={`flex w-fit items-center gap-2 text-ink-100 ${className}`} style={{ opacity: 0.45 }}>
      <Icon d={ICONS.mic} size={14} />
      <span className="flex h-4 items-center gap-[3px]">
        {METER_BARS.map((_, i) => <span key={i} data-bar className="block h-4 w-[3px] rounded-full bg-current" style={{ transform: "scaleY(0.2)" }} />)}
      </span>
    </div>
  );
}
