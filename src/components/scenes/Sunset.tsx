'use client';

import { useId } from 'react';
import { peaks, ridge, rng, sceneRoot, starField, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const SHORE = 640;
const FAR = peaks(31, SHORE, 190, 12, true);
const NEAR = ridge(9, SHORE + 20, 70, 5);
// The first stars of the evening, only high up where the sky has gone dark.
const STARS = starField(83, 34, 300);

// Glints on the water: short horizontal dashes under the afterglow, wider toward the shore.
const GLINTS = (() => {
  const r = rng(77);
  return Array.from({ length: 40 }, (_, i) => {
    const t = i / 40;
    const y = SHORE + 14 + t * t * 340;
    const spread = 60 + t * 240;
    const w = 18 + r() * (34 + t * 120);
    return { x: 800 + (r() - 0.5) * spread * 2 - w / 2, y, w, h: 1.2 + t * 2.2, o: 0.06 + r() * 0.18 };
  });
})();

/** Dusk lake: the sun has just set; a low ember afterglow over violet ridges and a still, dark lake. */
export function Sunset({ preview }: SceneProps) {
  const id = svgId(useId());
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2={SHORE / 1000}>
            <stop offset="0" stopColor="#060717" />
            <stop offset="0.35" stopColor="#0f1030" />
            <stop offset="0.62" stopColor="#221a42" />
            <stop offset="0.84" stopColor="#3e2446" />
            <stop offset="1" stopColor="#5a3044" />
          </linearGradient>
          <linearGradient id={`${id}water`} x1="0" y1={SHORE / 1000} x2="0" y2="1">
            <stop offset="0" stopColor="#2a1c38" />
            <stop offset="0.25" stopColor="#120f24" />
            <stop offset="1" stopColor="#05050c" />
          </linearGradient>
          {/* The sun is below the horizon: only a wide, low glow is left, centred under the shore line. */}
          <radialGradient id={`${id}after`} cx="0.5" cy="1" r="1" fx="0.5" fy="1">
            <stop offset="0" stopColor="#b8645a" stopOpacity="0.34" />
            <stop offset="0.35" stopColor="#8a4a5e" stopOpacity="0.14" />
            <stop offset="1" stopColor="#4a2c55" stopOpacity="0" />
          </radialGradient>
          <filter id={`${id}haze`} x="-5%" y="-200%" width="110%" height="500%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#e6e2f5">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.8} opacity={s.o * 0.55} />
          ))}
        </g>
        <rect x="0" y={SHORE - 300} width="1600" height="300" fill={`url(#${id}after)`} />
        {/* Thin cloud bands holding the last of the light. */}
        <g fill="#a2637a" opacity="0.18" filter={`url(#${id}haze)`}>
          <rect x="120" y="430" width="620" height="6" rx="3" />
          <rect x="980" y="400" width="520" height="5" rx="2.5" />
          <rect x="300" y="500" width="420" height="4" rx="2" />
          <rect x="1040" y="520" width="360" height="4" rx="2" />
        </g>

        <path d={FAR} fill="#241838" opacity="0.92" />
        <path d={NEAR.d} fill="#140e22" />

        <rect y={SHORE} width="1600" height={1000 - SHORE} fill={`url(#${id}water)`} />
        <rect y={SHORE} width="1600" height="1.5" fill="#d39a86" opacity="0.22" />
        {/* A small dock on the near shore for scale. */}
        <g fill="#06050c">
          <rect x="140" y="760" width="360" height="10" />
          {[160, 240, 320, 400, 480].map((x) => (
            <rect key={x} x={x} y="766" width="7" height="44" />
          ))}
        </g>
      </Layer>
      {/* Glints in two composited layers that shimmer slowly, out of step. */}
      {[0, 1].map((group) => (
        <Layer
          key={group}
          className={preview ? '' : 'scene-shimmer'}
          style={preview ? undefined : { animationDelay: `${-group * 2.4}s`, animationDuration: `${5 + group * 1.6}s` }}
        >
          <g fill="#d9aa94">
            {GLINTS.map((g, i) =>
              i % 2 === group ? <rect key={i} x={g.x} y={g.y} width={g.w} height={g.h} rx={g.h / 2} opacity={g.o} /> : null,
            )}
          </g>
        </Layer>
      ))}
      <Vignette strength={0.4} />
    </div>
  );
}

export const SunsetPreview = () => <Sunset preview />;
