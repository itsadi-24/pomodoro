'use client';

import { useRef } from 'react';
import { useSettings } from '@/stores/settings';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';

const COUNT = 60;

/** Glowing dust motes drifting slowly upward with a little sway. */
function motesPainter(): CanvasPainter {
  interface Mote { x: number; y: number; r: number; v: number; phase: number; sway: number; a: number }
  let motes: Mote[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Mote => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: 0.8 + Math.random() * 2.2,
    v: 8 + Math.random() * 22,
    phase: Math.random() * Math.PI * 2,
    sway: 6 + Math.random() * 18,
    a: 0.25 + Math.random() * 0.5,
  });
  return {
    resize(w, h) {
      motes = Array.from({ length: COUNT }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y -= m.v * dt;
        if (m.y < -10) Object.assign(m, make(w, h, false));
        const x = m.x + Math.sin(t * 0.6 + m.phase) * m.sway;
        // Fade in from the bottom and out near the top.
        const edge = Math.min(1, m.y / (h * 0.15), (h - m.y) / (h * 0.15));
        const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, m.r * 4);
        g.addColorStop(0, `rgba(255, 244, 220, ${m.a * Math.max(0, edge)})`);
        g.addColorStop(1, 'rgba(255, 244, 220, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, m.y, m.r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** Small stars that twinkle in place, mostly in the upper part of the screen. */
function starsPainter(): CanvasPainter {
  interface Twinkle { x: number; y: number; r: number; speed: number; phase: number }
  let stars: Twinkle[] = [];
  let t = 0;
  return {
    resize(w, h) {
      stars = Array.from({ length: COUNT }, () => ({
        x: Math.random() * w,
        y: Math.pow(Math.random(), 1.6) * h * 0.75,
        r: 0.6 + Math.random() * 1.4,
        speed: 0.6 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
      }));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.r > 1.6) {
          // A faint cross-glint on the brightest.
          ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.25})`;
          ctx.fillRect(s.x - s.r * 3, s.y - 0.4, s.r * 6, 0.8);
          ctx.fillRect(s.x - 0.4, s.y - s.r * 3, 0.8, s.r * 6);
        }
      }
    },
  };
}

const PAINTERS = { motes: motesPainter, stars: starsPainter } as const;

/** Full-viewport particle layer over the scene: Off / Motes / Stars. */
export function Ambient() {
  const ambient = useSettings((s) => s.ambient);
  const ref = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(ref, ambient === 'off' ? null : PAINTERS[ambient]);
  if (ambient === 'off') return null;
  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />;
}
