'use client';

import { useId, useRef } from 'react';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';
import { H, ridge, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(121, 70, 480);
const FAR = ridge(122, 700, 75, 8);
const NEAR = ridge(123, 790, 50, 6);

const BLOSSOMS = (() => {
  const r = rng(124);
  const clusters: { x: number; y: number; rad: number; o: number; pale: boolean }[] = [];
  // Left arching branch clusters
  const leftPts: [number, number][] = [[40, 120], [130, 145], [220, 190], [310, 215], [385, 250], [115, 70], [250, 125]];
  // Right arching branch clusters
  const rightPts: [number, number][] = [[1560, 110], [1470, 155], [1380, 185], [1295, 225], [1215, 260], [1455, 75], [1345, 120]];
  for (const [cx, cy] of [...leftPts, ...rightPts]) {
    for (let i = 0; i < 8; i++) {
      clusters.push({
        x: cx + (r() - 0.5) * 95,
        y: cy + (r() - 0.5) * 65,
        rad: 7 + r() * 14,
        o: 0.28 + r() * 0.45,
        pale: r() < 0.45,
      });
    }
  }
  return clusters;
})();

const STILL_PETALS = (() => {
  const r = rng(125);
  return Array.from({ length: 22 }, () => ({
    x: r() * W,
    y: 120 + r() * 760,
    rot: r() * 180,
    o: 0.35 + r() * 0.5,
  }));
})();

function petalsPainter(): CanvasPainter {
  interface Petal { x: number; y: number; rx: number; ry: number; vx: number; vy: number; rot: number; vr: number; phase: number; a: number }
  let petals: Petal[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Petal => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -20,
    rx: 3 + Math.random() * 4,
    ry: 1.8 + Math.random() * 2.2,
    vx: 10 + Math.random() * 22,
    vy: 16 + Math.random() * 24,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 1.4,
    phase: Math.random() * Math.PI * 2,
    a: 0.35 + Math.random() * 0.45,
  });
  return {
    resize(w, h) {
      petals = Array.from({ length: 34 }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.x += (p.vx + Math.sin(t * 0.8 + p.phase) * 18) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > h + 20 || p.x > w + 30) Object.assign(p, make(w, h, false));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(248, 198, 214, ${p.a})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
  };
}

/** Blossom night: spring twilight moon, silhouetted sakura branches, and drifting rose petals. */
export function Cherry({ preview }: SceneProps) {
  const id = svgId(useId());
  const canvas = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(canvas, preview ? null : petalsPainter);
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.82">
            <stop offset="0" stopColor="#09081b" />
            <stop offset="0.52" stopColor="#1b1438" />
            <stop offset="1" stopColor="#352147" />
          </linearGradient>
          <radialGradient id={`${id}moon`}>
            <stop offset="0" stopColor="#fff3f0" stopOpacity="0.95" />
            <stop offset="0.28" stopColor="#f7dbe3" stopOpacity="0.35" />
            <stop offset="1" stopColor="#e6a8c2" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}sky)`} />
        <g fill="#f5e6f2">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.85} opacity={s.o * 0.6} />
          ))}
        </g>
        <circle cx="800" cy="300" r="190" fill={`url(#${id}moon)`} />
        <circle cx="800" cy="300" r="46" fill="#fff2f0" opacity="0.9" />
        <path d={FAR.d} fill="#18112d" opacity="0.85" />
        <path d={NEAR.d} fill="#0e0a1d" />
        {/* Arching cherry branches */}
        <path
          d="M -20 40 Q 150 140 280 190 Q 360 220 420 265 M 110 115 Q 200 105 275 130 M 1620 30 Q 1450 135 1320 195 Q 1245 230 1185 275 M 1495 108 Q 1405 102 1325 128"
          stroke="#120a18"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
        <g>
          {BLOSSOMS.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.rad} fill={b.pale ? '#f9d4e0' : '#df98b6'} opacity={b.o} />
          ))}
        </g>
        {preview && (
          <g>
            {STILL_PETALS.map((p, i) => (
              <ellipse
                key={i}
                cx={p.x}
                cy={p.y}
                rx="5"
                ry="2.6"
                fill="#f8c6d6"
                opacity={p.o}
                transform={`rotate(${p.rot} ${p.x} ${p.y})`}
              />
            ))}
          </g>
        )}
      </Layer>
      {!preview && <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />}
      <Vignette strength={0.34} />
    </div>
  );
}

export const CherryPreview = () => <Cherry preview />;
