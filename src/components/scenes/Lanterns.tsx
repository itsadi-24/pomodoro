'use client';

import { useId, useRef } from 'react';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';
import { H, ridge, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(101, 85, 520);
const FAR = ridge(102, 650, 85, 9);
const NEAR = ridge(103, 725, 55, 7);

const STILL_LANTERNS = (() => {
  const r = rng(104);
  return Array.from({ length: 16 }, () => ({
    x: 120 + r() * (W - 240),
    y: 120 + r() * 540,
    s: 0.55 + r() * 0.9,
    o: 0.5 + r() * 0.45,
  }));
})();

function lanternSprite(): HTMLCanvasElement {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255, 236, 178, 0.95)');
    grad.addColorStop(0.18, 'rgba(255, 174, 88, 0.55)');
    grad.addColorStop(0.45, 'rgba(240, 120, 52, 0.16)');
    grad.addColorStop(1, 'rgba(240, 120, 52, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    // Tiny warm paper lantern body at the centre.
    g.fillStyle = 'rgba(255, 224, 150, 0.9)';
    g.beginPath();
    g.roundRect(s / 2 - 4, s / 2 - 5.5, 8, 11, 2.5);
    g.fill();
  }
  return c;
}

function lanternsPainter(): CanvasPainter {
  interface Lantern { x: number; y: number; size: number; v: number; sway: number; phase: number; a: number }
  let items: Lantern[] = [];
  let sprite: HTMLCanvasElement | null = null;
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Lantern => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h * 0.85 : h * 0.85 + Math.random() * 60,
    size: 28 + Math.random() * 42,
    v: 5 + Math.random() * 11,
    sway: 10 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
    a: 0.45 + Math.random() * 0.45,
  });
  return {
    resize(w, h) {
      const n = Math.round(Math.max(12, Math.min(24, (w * h) / 55000)));
      items = Array.from({ length: n }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      sprite ??= lanternSprite();
      t += dt;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      for (const l of items) {
        l.y -= l.v * dt;
        if (l.y < -80) Object.assign(l, make(w, h, false));
        const x = l.x + Math.sin(t * 0.25 + l.phase) * l.sway;
        const flicker = 0.88 + 0.12 * Math.sin(t * 2.2 + l.phase * 3);
        const edge = Math.min(1, Math.max(0, (l.y + 40) / (h * 0.18)));
        const dx = (x - cx) / (w * 0.34);
        const dy = (l.y - cy) / (h * 0.32);
        const centre = Math.min(1, 0.35 + 0.65 * Math.min(1, dx * dx + dy * dy));
        ctx.globalAlpha = l.a * flicker * edge * centre;
        ctx.drawImage(sprite, x - l.size / 2, l.y - l.size / 2, l.size, l.size);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Floating lanterns: warm sky lanterns drifting upward over calm twilight water. */
export function Lanterns({ preview }: SceneProps) {
  const id = svgId(useId());
  const canvas = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(canvas, preview ? null : lanternsPainter);
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.76">
            <stop offset="0" stopColor="#07071a" />
            <stop offset="0.52" stopColor="#141335" />
            <stop offset="0.82" stopColor="#261c42" />
            <stop offset="1" stopColor="#352348" />
          </linearGradient>
          <linearGradient id={`${id}water`} x1="0" y1="0.75" x2="0" y2="1">
            <stop offset="0" stopColor="#18122b" />
            <stop offset="0.5" stopColor="#0d0b1e" />
            <stop offset="1" stopColor="#060612" />
          </linearGradient>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" stopColor="#ffeab0" />
            <stop offset="0.22" stopColor="#f89d4e" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f07232" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}sky)`} />
        <g fill="#f0e8ff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.85} opacity={s.o * 0.65} />
          ))}
        </g>
        <path d={FAR.d} fill="#14112b" opacity="0.85" />
        <path d={NEAR.d} fill="#0c0a1c" />
        <rect x="0" y="755" width={W} height={245} fill={`url(#${id}water)`} />
        {preview && (
          <g>
            {STILL_LANTERNS.map((l, i) => (
              <g key={i} opacity={l.o}>
                <circle cx={l.x} cy={l.y} r={34 * l.s} fill={`url(#${id}glow)`} />
                <rect x={l.x - 4 * l.s} y={l.y - 5.5 * l.s} width={8 * l.s} height={11 * l.s} rx={2.5 * l.s} fill="#ffe29e" />
              </g>
            ))}
          </g>
        )}
      </Layer>
      {!preview && <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />}
      <Layer>
        {/* Gentle distant water reflections */}
        <g opacity="0.2">
          <ellipse cx="420" cy="830" rx="55" ry="4" fill="#f7b26b" />
          <ellipse cx="1160" cy="865" rx="70" ry="5" fill="#f7b26b" />
          <ellipse cx="810" cy="915" rx="95" ry="6" fill="#e89a58" />
        </g>
      </Layer>
      <Vignette strength={0.38} />
    </div>
  );
}

export const LanternsPreview = () => <Lanterns preview />;
