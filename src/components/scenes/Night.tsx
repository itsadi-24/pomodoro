'use client';

import { useId } from 'react';
import { pineRow, ridge, sceneRoot, starField, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(11, 140, 620);
const HILL_FAR = ridge(3, 690, 120, 7);
const HILL_MID = ridge(8, 770, 110, 8);
const HILL_NEAR = ridge(21, 860, 90, 6);
const PINES_MID = pineRow(5, HILL_MID, 30, 64, 40, 0.55);
const PINES_NEAR = pineRow(14, HILL_NEAR, 70, 150, 64, 0.7);

/** Night sky: deep indigo, softly twinkling stars, a pale crescent moon, rolling hills with pines. */
export function Night({ preview }: SceneProps) {
  const id = svgId(useId());
  const twinkle = (group: number) =>
    STARS.filter((_, i) => i % 3 === 0 && (i / 3) % 2 === group).map((s, i) => (
      <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
    ));
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#04061a" />
            <stop offset="0.45" stopColor="#0b1033" />
            <stop offset="0.75" stopColor="#171a45" />
            <stop offset="1" stopColor="#221f4f" />
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#e8ebff">
          {STARS.map((s, i) => (i % 3 ? <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} /> : null))}
        </g>
      </Layer>
      {/* Every third star twinkles: two groups fading out of step, each its own composited layer. */}
      <Layer className={preview ? '' : 'scene-twinkle'}>
        <g fill="#fff">{twinkle(0)}</g>
      </Layer>
      <Layer className={preview ? '' : 'scene-twinkle'} style={preview ? undefined : { animationDelay: '-2.6s', animationDuration: '6.5s' }}>
        <g fill="#fff">{twinkle(1)}</g>
      </Layer>
      <Layer>
        <defs>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" stopColor="#efe8d2" stopOpacity="0.22" />
            <stop offset="0.4" stopColor="#b9b4e8" stopOpacity="0.06" />
            <stop offset="1" stopColor="#c9c3ff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}mist`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b5a9c" stopOpacity="0" />
            <stop offset="1" stopColor="#5b5a9c" stopOpacity="0.16" />
          </linearGradient>
          <mask id={`${id}moon`}>
            <circle cx="1180" cy="210" r="54" fill="white" />
            <circle cx="1206" cy="192" r="50" fill="black" />
          </mask>
        </defs>
        <circle cx="1180" cy="210" r="260" fill={`url(#${id}glow)`} />
        <circle cx="1180" cy="210" r="54" fill="#e9e3cc" mask={`url(#${id}moon)`} />
        <path d={HILL_FAR.d} fill="#191a40" />
        <rect y="560" width="1600" height="240" fill={`url(#${id}mist)`} />
        <path d={HILL_MID.d} fill="#10122e" />
        <path d={PINES_MID} fill="#10122e" />
        <path d={HILL_NEAR.d} fill="#07081a" />
        <path d={PINES_NEAR} fill="#07081a" />
      </Layer>
      <Vignette strength={0.4} />
    </div>
  );
}

export const NightPreview = () => <Night preview />;
