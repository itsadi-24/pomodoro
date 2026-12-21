'use client';

import { useId, useRef } from 'react';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';
import { pineRow, ridge, rng, sceneRoot, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const HILL_FAR = ridge(71, 650, 110, 7);
const HILL_MID = ridge(73, 760, 100, 7);
const HILL_NEAR = ridge(79, 880, 80, 6);
const PINES_FAR = pineRow(72, HILL_FAR, 26, 52, 30, 0.6);
const PINES_MID = pineRow(74, HILL_MID, 46, 96, 44, 0.55);
const PINES_NEAR = pineRow(80, HILL_NEAR, 110, 210, 70, 0.6);

// Flakes frozen in place for the preview (and the look of a paused frame).
const STILL_FLAKES = (() => {
  const r = rng(303);
  return Array.from({ length: 70 }, () => ({ x: r() * 1600, y: r() * 1000, r: 1.4 + Math.pow(r(), 2) * 3, o: 0.3 + r() * 0.45 }));
})();

/** One soft round flake, drawn once and stamped with drawImage (no per-frame gradients or blur). */
function flakeSprite(): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(236, 241, 255, 1)');
    grad.addColorStop(0.3, 'rgba(236, 241, 255, 0.8)');
    grad.addColorStop(0.6, 'rgba(236, 241, 255, 0.22)');
    grad.addColorStop(1, 'rgba(236, 241, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
  return c;
}

function snowPainter(): CanvasPainter {
  interface Flake { x: number; y: number; r: number; v: number; sway: number; freq: number; phase: number; a: number }
  let flakes: Flake[] = [];
  let sprite: HTMLCanvasElement | null = null;
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean, small: boolean): Flake => {
    // Depth 0 (far) … 1 (near): nearer flakes are bigger, brighter and fall a little faster.
    const z = Math.pow(Math.random(), 1.6);
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -10 - Math.random() * 60,
      r: (small ? 0.8 : 1) * (1.5 + z * 3),
      v: 14 + z * 26 + Math.random() * 6,
      sway: 6 + z * 18,
      freq: 0.25 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
      a: 0.4 + z * 0.45,
    };
  };
  let small = false;
  return {
    resize(w, h) {
      small = w < 640;
      const n = Math.round(Math.max(30, Math.min(80, (w * h) / 12000)));
      flakes = Array.from({ length: n }, () => make(w, h, true, small));
    },
    draw(ctx, w, h, dt) {
      sprite ??= flakeSprite();
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > h + 10) Object.assign(f, make(w, h, false, small));
        const x = f.x + Math.sin(t * f.freq + f.phase) * f.sway;
        const d = f.r * 4;
        ctx.globalAlpha = f.a;
        ctx.drawImage(sprite, x - d / 2, f.y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Snowfall: soft snow drifting down over quiet pine hills on a deep winter night. */
export function Snow({ preview }: SceneProps) {
  const id = svgId(useId());
  const canvas = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(canvas, preview ? null : snowPainter);
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.75">
            <stop offset="0" stopColor="#050815" />
            <stop offset="0.5" stopColor="#0d1428" />
            <stop offset="1" stopColor="#1b2540" />
          </linearGradient>
          {/* Snow-covered slopes catch a little light at the crest and fall off into shade. */}
          <linearGradient id={`${id}far`} x1="0" y1="0.55" x2="0" y2="0.85">
            <stop offset="0" stopColor="#2a3550" />
            <stop offset="1" stopColor="#141b2f" />
          </linearGradient>
          <linearGradient id={`${id}mid`} x1="0" y1="0.62" x2="0" y2="0.95">
            <stop offset="0" stopColor="#222c45" />
            <stop offset="1" stopColor="#0e1424" />
          </linearGradient>
          <linearGradient id={`${id}near`} x1="0" y1="0.78" x2="0" y2="1">
            <stop offset="0" stopColor="#1c2540" />
            <stop offset="1" stopColor="#080c18" />
          </linearGradient>
          <radialGradient id={`${id}glow`} cx="0.24" cy="0.2" r="0.5">
            <stop offset="0" stopColor="#9fb0d8" stopOpacity="0.12" />
            <stop offset="1" stopColor="#9fb0d8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        {/* Moonlight diffused through the snow cloud, top left. */}
        <rect width="1600" height="1000" fill={`url(#${id}glow)`} />
        <path d={HILL_FAR.d} fill={`url(#${id}far)`} />
        <path d={PINES_FAR} fill="#10172a" />
        <path d={HILL_MID.d} fill={`url(#${id}mid)`} />
        <path d={PINES_MID} fill="#0a1020" />
        <path d={HILL_NEAR.d} fill={`url(#${id}near)`} />
        <path d={PINES_NEAR} fill="#050810" />
        {preview && (
          <g fill="#e6ecff">
            {STILL_FLAKES.map((f, i) => (
              <circle key={i} cx={f.x} cy={f.y} r={f.r} opacity={f.o} />
            ))}
          </g>
        )}
      </Layer>
      {!preview && <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />}
      <Vignette strength={0.38} />
    </div>
  );
}

export const SnowPreview = () => <Snow preview />;
