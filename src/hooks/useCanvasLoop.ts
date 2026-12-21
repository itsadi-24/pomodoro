'use client';

import { useEffect, type RefObject } from 'react';

export interface CanvasPainter {
  /** Called on start and on every resize with CSS-pixel size. */
  resize: (w: number, h: number) => void;
  /** Draw one frame; `dt` is seconds since the last frame (0 for a static frame). */
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => void;
}

/**
 * Runs a requestAnimationFrame loop on a full-size canvas.
 * Stops while the tab is hidden; draws a single static frame under prefers-reduced-motion.
 * `makePainter` is called once per mount (keep it stable, or pass a key that changes).
 */
export function useCanvasLoop(ref: RefObject<HTMLCanvasElement | null>, makePainter: (() => CanvasPainter) | null) {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !makePainter) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const painter = makePainter();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      painter.resize(w, h);
      if (reduce) painter.draw(ctx, w, h, 0);
    };

    const frame = (t: number) => {
      const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
      last = t;
      painter.draw(ctx, w, h, dt);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (reduce || raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    size();
    start();
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      window.removeEventListener('resize', size);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ref, makePainter]);
}
