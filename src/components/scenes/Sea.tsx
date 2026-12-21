'use client';

import { useId } from 'react';
import { rng, sceneRoot, starField, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const HORIZON = 600;
const MOON = { x: 1170, y: 230, r: 38 };
const STARS = starField(97, 90, 520);
// A low headland on the left of the horizon, for scale.
const HEADLAND = `M -60 ${HORIZON + 2} L -60 ${HORIZON - 44} C 40 ${HORIZON - 60} 130 ${HORIZON - 62} 220 ${HORIZON - 46} C 320 ${HORIZON - 28} 420 ${HORIZON - 12} 520 ${HORIZON - 5} C 570 ${HORIZON - 2} 610 ${HORIZON} 640 ${HORIZON + 2} Z`;

/**
 * Wave crests: short, slightly arched strokes in rows that get wider and further apart toward the
 * viewer. Rows run past both edges so the layer can drift sideways without showing an end.
 */
function waveRows(seed: number, rows: number): { d: string; w: number; o: number }[] {
  const r = rng(seed);
  return Array.from({ length: rows }, (_, i) => {
    const t = (i + r() * 0.6) / rows;
    const y = HORIZON + 8 + t * t * (1000 - HORIZON);
    const len = 30 + t * 220;
    const lift = 1 + t * 7;
    let d = '';
    for (let x = -360 + r() * len; x < 1960; x += len * (1.6 + r() * 1.6)) {
      const l = len * (0.6 + r() * 0.6);
      d += `M ${x.toFixed(1)} ${y.toFixed(1)} Q ${(x + l / 2).toFixed(1)} ${(y - lift).toFixed(1)} ${(x + l).toFixed(1)} ${y.toFixed(1)} `;
    }
    return { d, w: 0.7 + t * 2, o: 0.04 + t * 0.07 };
  });
}
const WAVES_A = waveRows(5, 22);
const WAVES_B = waveRows(6, 18);

// The moon's path: dashes under the moon, widening toward the shore; split in two groups to twinkle.
const GLINTS = (() => {
  const r = rng(29);
  return Array.from({ length: 64 }, (_, i) => {
    const t = i / 64;
    const y = HORIZON + 4 + t * t * 392;
    // Gaussian-ish spread: most glints near the column's centre, a few straying out.
    const spread = (10 + t * 120) * (r() + r() - 1);
    const w = 4 + r() * (10 + t * 60);
    return { x: MOON.x + spread - w / 2, y, w, h: 1 + t * 1.8, o: 0.1 + r() * 0.35 };
  });
})();

/** Moonlit sea: a small full moon, its path glinting on slow, drifting swells under a navy sky. */
export function Sea({ preview }: SceneProps) {
  const id = svgId(useId());
  const waves = (rows: typeof WAVES_A) => (
    <g fill="none" stroke="#9fb2d8" strokeLinecap="round">
      {rows.map((w, i) => (
        <path key={i} d={w.d} strokeWidth={w.w} opacity={w.o} />
      ))}
    </g>
  );
  const glints = (group: number) => (
    <g fill="#e4e6f2">
      {GLINTS.map((g, i) => (i % 2 === group ? <rect key={i} x={g.x} y={g.y} width={g.w} height={g.h} rx={g.h / 2} opacity={g.o} /> : null))}
    </g>
  );
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2={HORIZON / 1000}>
            <stop offset="0" stopColor="#03061a" />
            <stop offset="0.55" stopColor="#0a1433" />
            <stop offset="1" stopColor="#16264a" />
          </linearGradient>
          <linearGradient id={`${id}sea`} x1="0" y1={HORIZON / 1000} x2="0" y2="1">
            <stop offset="0" stopColor="#0f1c3a" />
            <stop offset="0.35" stopColor="#0a1329" />
            <stop offset="1" stopColor="#040814" />
          </linearGradient>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" stopColor="#e9e6d6" stopOpacity="0.2" />
            <stop offset="0.35" stopColor="#a9b6e0" stopOpacity="0.06" />
            <stop offset="1" stopColor="#a9b6e0" stopOpacity="0" />
          </radialGradient>
          {/* A soft, edgeless sheen on the water beneath the moon. */}
          <radialGradient id={`${id}sheen`}>
            <stop offset="0" stopColor="#b9c4e4" stopOpacity="0.07" />
            <stop offset="1" stopColor="#b9c4e4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#e8ebff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.85} opacity={s.o * 0.75} />
          ))}
        </g>
        <circle cx={MOON.x} cy={MOON.y} r="240" fill={`url(#${id}glow)`} />
        <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill="#e4e1d3" />
        <circle cx={MOON.x - 10} cy={MOON.y - 8} r="9" fill="#d6d2c2" opacity="0.5" />
        <circle cx={MOON.x + 12} cy={MOON.y + 10} r="6" fill="#d6d2c2" opacity="0.4" />
        <rect y={HORIZON} width="1600" height={1000 - HORIZON} fill={`url(#${id}sea)`} />
        <ellipse cx={MOON.x} cy={HORIZON + 230} rx="200" ry="260" fill={`url(#${id}sheen)`} />
        <rect y={HORIZON} width="1600" height="1" fill="#8da0c8" opacity="0.14" />
        <path d={HEADLAND} fill="#050a19" />
      </Layer>

      {/* Two swell layers drift sideways out of step; each is one composited box. */}
      <Layer bleed className={preview ? '' : 'scene-wave'}>
        {waves(WAVES_A)}
      </Layer>
      <Layer bleed className={preview ? '' : 'scene-wave'} style={preview ? undefined : { animationDuration: '34s', animationDelay: '-17s', animationDirection: 'alternate-reverse' }}>
        {waves(WAVES_B)}
      </Layer>

      {/* The moon glint twinkles: two groups fading out of step. */}
      <Layer className={preview ? '' : 'scene-shimmer'} style={preview ? undefined : { animationDuration: '4.5s' }}>
        {glints(0)}
      </Layer>
      <Layer className={preview ? '' : 'scene-shimmer'} style={preview ? undefined : { animationDuration: '6s', animationDelay: '-2.2s' }}>
        {glints(1)}
      </Layer>
      <Vignette strength={0.4} />
    </div>
  );
}

export const SeaPreview = () => <Sea preview />;
