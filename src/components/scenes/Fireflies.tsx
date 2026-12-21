'use client';

import { useId, useRef } from 'react';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';
import { H, pineRow, ridge, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(61, 80, 460);
const TREELINE = ridge(37, 640, 60, 8);
const TREES = pineRow(38, TREELINE, 40, 110, 38, 0.75);
const MEADOW = ridge(39, 720, 40, 6);

/** Grass blades along the bottom edge: thin curved spikes, taller toward the corners. */
const GRASS = (() => {
  const r = rng(52);
  let d = '';
  for (let x = -20; x < W + 20; x += 5 + r() * 9) {
    const edge = Math.abs(x - W / 2) / (W / 2);
    const h = 30 + r() * 70 + edge * edge * 140;
    const lean = (r() - 0.5) * h * 0.5;
    const half = 1.6 + r() * 2.2;
    d += `M ${(x - half).toFixed(1)} ${H} Q ${(x + lean * 0.3).toFixed(1)} ${(H - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(H - h).toFixed(1)} Q ${(x + lean * 0.3 + half).toFixed(1)} ${(H - h * 0.55).toFixed(1)} ${(x + half).toFixed(1)} ${H} Z `;
  }
  return d;
})();

// Fireflies frozen in place for the preview.
const STILL_FLIES = (() => {
  const r = rng(88);
  return Array.from({ length: 22 }, () => ({ x: r() * W, y: 560 + r() * 400, o: 0.25 + r() * 0.65 }));
})();

const GLOW = '214, 236, 140';

/** One soft glow, drawn once on its own canvas and stamped with drawImage each frame (no shadowBlur). */
function glowSprite(): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(250, 255, 225, 1)');
    grad.addColorStop(0.1, `rgba(${GLOW}, 0.95)`);
    grad.addColorStop(0.22, `rgba(${GLOW}, 0.45)`);
    grad.addColorStop(0.5, `rgba(${GLOW}, 0.12)`);
    grad.addColorStop(1, `rgba(${GLOW}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
  return c;
}

function firefliesPainter(): CanvasPainter {
  interface Fly { x: number; y: number; heading: number; speed: number; size: number; period: number; phase: number; peak: number }
  let flies: Fly[] = [];
  let sprite: HTMLCanvasElement | null = null;
  let t = 0;
  // They keep to the meadow: from a little above the treeline down to the bottom.
  const band = (h: number) => [h * 0.42, h * 0.98] as const;
  return {
    resize(w, h) {
      const n = Math.round(Math.max(12, Math.min(25, (w * h) / 50000)));
      const [top, bottom] = band(h);
      flies = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: top + Math.random() * (bottom - top),
        heading: Math.random() * Math.PI * 2,
        speed: 6 + Math.random() * 10,
        size: 30 + Math.random() * 22,
        period: 3 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        peak: 0.7 + Math.random() * 0.3,
      }));
    },
    draw(ctx, w, h, dt) {
      sprite ??= glowSprite();
      t += dt;
      ctx.clearRect(0, 0, w, h);
      const [top, bottom] = band(h);
      const cx = w / 2;
      const cy = h / 2;
      for (const f of flies) {
        // Wander: the heading turns slowly and smoothly; near the band's edges it eases back inward.
        f.heading += Math.sin(t * 0.3 + f.phase * 3) * 0.6 * dt + (Math.random() - 0.5) * 0.8 * dt;
        f.x += Math.cos(f.heading) * f.speed * dt;
        f.y += Math.sin(f.heading) * f.speed * 0.6 * dt;
        if (f.y < top) f.y += (top - f.y) * Math.min(1, dt);
        if (f.y > bottom) f.y -= (f.y - bottom) * Math.min(1, dt);
        if (f.x < -40) f.x = w + 40;
        if (f.x > w + 40) f.x = -40;
        // A slow pulse that rests near dark between glows.
        const s = 0.5 + 0.5 * Math.sin((t / f.period) * Math.PI * 2 + f.phase);
        // Dimmer behind the timer so the numbers stay clear.
        const dx = (f.x - cx) / (w * 0.32);
        const dy = (f.y - cy) / (h * 0.3);
        const centre = Math.min(1, 0.35 + 0.65 * Math.min(1, dx * dx + dy * dy));
        ctx.globalAlpha = (0.1 + 0.9 * s * Math.sqrt(s)) * f.peak * centre;
        ctx.drawImage(sprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Firefly meadow: a dark field and treeline under a deep-blue sky, with slow, softly pulsing fireflies. */
export function Fireflies({ preview }: SceneProps) {
  const id = svgId(useId());
  const canvas = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(canvas, preview ? null : firefliesPainter);
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.68">
            <stop offset="0" stopColor="#030616" />
            <stop offset="0.55" stopColor="#0a1434" />
            <stop offset="1" stopColor="#14244a" />
          </linearGradient>
          <linearGradient id={`${id}field`} x1="0" y1="0.7" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1428" />
            <stop offset="1" stopColor="#04070f" />
          </linearGradient>
          <radialGradient id={`${id}fly`}>
            <stop offset="0" stopColor="#f6ffd6" />
            <stop offset="0.12" stopColor={`rgb(${GLOW})`} stopOpacity="0.85" />
            <stop offset="0.35" stopColor={`rgb(${GLOW})`} stopOpacity="0.2" />
            <stop offset="1" stopColor={`rgb(${GLOW})`} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#e8ebff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} opacity={s.o * 0.6} />
          ))}
        </g>
        <path d={TREELINE.d} fill="#08101f" />
        <path d={TREES} fill="#08101f" />
        <path d={MEADOW.d} fill={`url(#${id}field)`} />
        {preview && (
          <g>
            {STILL_FLIES.map((f, i) => (
              <circle key={i} cx={f.x} cy={f.y} r="18" fill={`url(#${id}fly)`} opacity={f.o} />
            ))}
          </g>
        )}
      </Layer>
      {!preview && <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />}
      {/* The near grass sits in front of the fireflies. */}
      <Layer>
        <path d={GRASS} fill="#03050b" />
      </Layer>
      <Vignette strength={0.36} />
    </div>
  );
}

export const FirefliesPreview = () => <Fireflies preview />;
