"use client";
// The seasonal look's snow (lib/season.ts): a short, quiet snowfall behind the Sing page while nothing plays, and
// behind the end card. It snows for a minute when the page comes up (and again when the window comes back to the
// front), then the last flakes land and nothing is drawn or timed at all: an idle window still costs nothing.
// A few dozen dots on one canvas, drawn 30 times a second; never while the window is hidden, and the pages only put
// it up while no song is being sung or learned. With reduced motion nothing moves: the flakes are drawn once, still.
import { useEffect, useRef } from "react";
import { useSeasonal } from "@/components/Seasonal";
import { INK } from "@/lib/colors";
import { flakeCount, flakeX, newFlake, stepFlakes, type Flake } from "@/lib/season";

/** How long it snows each time, in seconds (the last flakes take some twenty more to land). */
const SNOW_S = 60;

export default function Snow({ className = "" }: { className?: string }) {
  const on = useSeasonal();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext("2d");
    if (!on || !cv || !ctx) return;
    let w = 0, h = 0, flakes: Flake[] = [], raf = 0, last = 0, until = 0;
    const size = () => {
      const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK[100];
      for (const f of flakes) {
        const x = flakeX(f);
        ctx.globalAlpha = f.alpha;
        ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fill();
        // the near ones are soft at the edge
        if (f.r > 1.4) { ctx.globalAlpha = f.alpha * 0.13; ctx.beginPath(); ctx.arc(x, f.y, f.r * 1.7, 0, 6.2832); ctx.fill(); }
      }
    };
    // reduced motion: the same flakes, hanging still (drawn again only when the frame changes size)
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const still = new ResizeObserver(() => {
        size();
        flakes = Array.from({ length: flakeCount(w, h) }, () => newFlake(w, h, false));
        draw();
      });
      still.observe(cv);
      return () => still.disconnect();
    }
    const frame = (t: number) => {
      raf = 0;
      // (every other frame of a 60 Hz screen: snow is slow)
      if (t - last >= 30) {
        flakes = stepFlakes(flakes, Math.min(0.1, (t - last) / 1000), w, h, t < until);
        last = t;
        draw();
      }
      if (flakes.length) raf = requestAnimationFrame(frame);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; flakes = []; ctx.clearRect(0, 0, w, h); };
    const start = () => {
      if (document.visibilityState !== "visible") return stop();
      last = performance.now(); until = last + SNOW_S * 1000;
      if (raf) return;                                  // snowing already: it snows on
      size();
      if (w < 1 || h < 1) return;
      // the air keeps what's still falling; the rest start anywhere down the frame
      const n = flakeCount(w, h);
      while (flakes.length < n) flakes.push(newFlake(w, h, false));
      raf = requestAnimationFrame(frame);
    };
    const resized = new ResizeObserver(() => { if (raf) size(); });
    resized.observe(cv);
    document.addEventListener("visibilitychange", start);
    addEventListener("focus", start);
    start();
    return () => { stop(); resized.disconnect(); document.removeEventListener("visibilitychange", start); removeEventListener("focus", start); };
  }, [on]);
  if (!on) return null;
  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
