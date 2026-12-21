'use client';

import { useId } from 'react';
import { H, ridge, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(19, 70, 420);
/**
 * A mountain range: a handful of seeded peaks with straight, slightly uneven flanks, merged into one
 * skyline with a little rough jitter. With `valley`, peaks near the middle are lower (the timer sits there).
 */
function range(seed: number, baseY: number, n: number, hMin: number, hMax: number, wMin: number, wMax: number, valley = false): string {
  const r = rng(seed);
  const tops = Array.from({ length: n }, () => ({ c: -100 + r() * (W + 200), h: hMin + r() * (hMax - hMin), w: wMin + r() * (wMax - wMin), skew: 0.7 + r() * 0.6 }));
  let d = `M -50 ${H}`;
  let jitter = 0;
  for (let x = -50; x <= W + 50; x += 10) {
    let top = 0;
    for (const p of tops) {
      const dx = x - p.c;
      const t = 1 - Math.abs(dx) / (dx < 0 ? p.w : p.w * p.skew);
      if (t > 0) top = Math.max(top, p.h * t);
    }
    if (valley) top *= Math.min(1, 0.4 + Math.abs(x - W / 2) / 700);
    jitter = jitter * 0.55 + (r() - 0.5) * 7;
    d += ` L ${x} ${(baseY - top + jitter).toFixed(1)}`;
  }
  return `${d} L ${W + 50} ${H} Z`;
}

// Four ranges, far to near: each nearer one darker, the far ones paler with haze.
const RANGE_1 = range(101, 640, 9, 120, 300, 200, 360, true);
const RANGE_2 = range(103, 740, 8, 90, 230, 180, 320, true);
const RANGE_3 = range(107, 850, 7, 70, 180, 160, 300);
const RANGE_4 = ridge(109, 930, 90, 6).d;

/** Misty peaks: layered blue mountain ridges under a quiet night sky, with two slow drifting mist banks. */
export function Peaks({ preview }: SceneProps) {
  const id = svgId(useId());
  const mistBand = (key: string, y: number, height: number, opacity: number) => (
    <>
      <defs>
        <linearGradient id={`${id}mist${key}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7f92bd" stopOpacity="0" />
          <stop offset="0.5" stopColor="#7f92bd" stopOpacity={opacity} />
          <stop offset="1" stopColor="#7f92bd" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="-300" y={y} width="2200" height={height} fill={`url(#${id}mist${key})`} />
    </>
  );
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.7">
            <stop offset="0" stopColor="#040817" />
            <stop offset="0.6" stopColor="#0b1531" />
            <stop offset="1" stopColor="#18284a" />
          </linearGradient>
          <radialGradient id={`${id}moon`}>
            <stop offset="0" stopColor="#dfe4f4" stopOpacity="0.16" />
            <stop offset="1" stopColor="#dfe4f4" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}r1`} x1="0" y1="0.3" x2="0" y2="0.7">
            <stop offset="0" stopColor="#1e2a46" />
            <stop offset="1" stopColor="#141d35" />
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#e8ebff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} opacity={s.o * 0.6} />
          ))}
        </g>
        <circle cx="330" cy="190" r="170" fill={`url(#${id}moon)`} />
        <circle cx="330" cy="190" r="20" fill="#e2e0d4" opacity="0.8" />
        <path d={RANGE_1} fill={`url(#${id}r1)`} />
        {mistBand('a', 520, 180, 0.12)}
        <path d={RANGE_2} fill="#101830" />
      </Layer>
      {/* Two mist banks drift sideways out of step, each one composited box. */}
      <Layer bleed className={preview ? '' : 'scene-mist'}>
        {mistBand('b', 610, 200, 0.16)}
      </Layer>
      <Layer>
        <path d={RANGE_3} fill="#0a1124" />
      </Layer>
      <Layer bleed className={preview ? '' : 'scene-mist'} style={preview ? undefined : { animationDuration: '46s', animationDelay: '-23s', animationDirection: 'alternate-reverse' }}>
        {mistBand('c', 740, 220, 0.14)}
      </Layer>
      <Layer>
        <path d={RANGE_4} fill="#050913" />
      </Layer>
      <Vignette strength={0.38} />
    </div>
  );
}

export const PeaksPreview = () => <Peaks preview />;
