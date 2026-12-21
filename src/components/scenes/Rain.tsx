'use client';

import { useId, useRef } from 'react';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';
import { rng, sceneRoot, svgId, svgProps, type SceneProps } from './art';
import { Vignette } from './Layer';

// Muted, mostly cool city lights; a few warm windows.
const BOKEH_COLORS = ['#c99a6a', '#8fa3c8', '#b5a48a', '#6f9fb0', '#8f83b8', '#a9b2c8'];
const BOKEH = (() => {
  const r = rng(404);
  return Array.from({ length: 70 }, () => ({
    x: r() * 1600,
    y: 330 + r() * 520,
    r: 10 + Math.pow(r(), 2) * 48,
    c: BOKEH_COLORS[Math.floor(r() * BOKEH_COLORS.length)],
    o: 0.1 + r() * 0.26,
  }));
})();

// Drops beaded on the glass.
const BEADS = (() => {
  const r = rng(9);
  return Array.from({ length: 120 }, () => ({ x: r() * 1600, y: r() * 1000, r: 1 + Math.pow(r(), 3) * 5 }));
})();

// Static streaks for the preview, which runs no canvas.
const STILL_STREAKS = (() => {
  const r = rng(55);
  return Array.from({ length: 60 }, () => ({ x: r() * 1600, y: r() * 1000, l: 30 + r() * 60 }));
})();

function rainPainter(): CanvasPainter {
  interface Drop { x: number; y: number; v: number; l: number; a: number }
  let drops: Drop[] = [];
  const spawn = (w: number, h: number, anywhere: boolean): Drop => ({
    x: Math.random() * (w + 100) - 50,
    y: anywhere ? Math.random() * h : -40 - Math.random() * 200,
    v: 520 + Math.random() * 380,
    l: 14 + Math.random() * 26,
    a: 0.06 + Math.random() * 0.16,
  });
  return {
    resize(w, h) {
      const n = Math.round(Math.min(150, (w * h) / 9000));
      drops = Array.from({ length: n }, () => spawn(w, h, true));
    },
    draw(ctx, w, h, dt) {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.2;
      const slant = 0.12;
      for (const d of drops) {
        d.y += d.v * dt;
        d.x += d.v * slant * dt;
        if (d.y > h + 40) Object.assign(d, spawn(w, h, false));
        ctx.strokeStyle = `rgba(190, 205, 235, ${d.a})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.l * slant, d.y - d.l);
        ctx.stroke();
      }
    },
  };
}

/** Rain on the window: dim, blurred city lights behind glass, a dark frame, soft falling rain. */
export function Rain({ preview }: SceneProps) {
  const id = svgId(useId());
  const canvas = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(canvas, preview ? null : rainPainter);

  return (
    <div className={sceneRoot}>
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#05080f" />
            <stop offset="0.55" stopColor="#0c111f" />
            <stop offset="1" stopColor="#151524" />
          </linearGradient>
          <filter id={`${id}blur`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={preview ? 6 : 10} />
          </filter>
          <linearGradient id={`${id}glass`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9fb6ff" stopOpacity="0.04" />
            <stop offset="0.5" stopColor="#9fb6ff" stopOpacity="0" />
            <stop offset="1" stopColor="#c9a07a" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        {/* Out-of-focus skyline lights. */}
        <g filter={`url(#${id}blur)`}>
          <path d="M0 640 h140 v-160 h90 v60 h120 v-220 h110 v140 h150 v-90 h130 v190 h160 v-260 h120 v170 h140 v-80 h170 v120 h120 V1000 H0 Z" fill="#0a0e1a" />
          {BOKEH.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.c} opacity={b.o} />
          ))}
        </g>
        <rect width="1600" height="1000" fill={`url(#${id}glass)`} />
        <g fill="#c3d0ea">
          {BEADS.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.07 + b.r * 0.02} />
          ))}
        </g>
        {preview && (
          <g stroke="#bccbe6" strokeWidth="2" opacity="0.18">
            {STILL_STREAKS.map((s, i) => (
              <line key={i} x1={s.x} y1={s.y} x2={s.x - s.l * 0.12} y2={s.y - s.l} />
            ))}
          </g>
        )}
      </svg>

      {!preview && <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />}
      <Vignette strength={0.42} />

      {/* Window frame drawn over the rain, stretched to the viewport. */}
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        {/* Off-centre mullion and a high transom keep the big pane clear behind the timer. */}
        <g fill="#04050a">
          <rect x="0" y="0" width="1600" height="34" />
          <rect x="0" y="0" width="34" height="1000" />
          <rect x="1566" y="0" width="34" height="1000" />
          <rect x="1180" y="0" width="30" height="1000" />
          <rect x="0" y="150" width="1600" height="20" />
          <rect x="0" y="930" width="1600" height="70" />
        </g>
        <g fill="#1d1f2c" opacity="0.7">
          <rect x="34" y="34" width="1146" height="3" />
          <rect x="1210" y="34" width="356" height="3" />
          <rect x="34" y="170" width="1146" height="3" />
          <rect x="1210" y="170" width="356" height="3" />
          <rect x="0" y="928" width="1600" height="3" />
        </g>
      </svg>
    </div>
  );
}

export const RainPreview = () => <Rain preview />;
