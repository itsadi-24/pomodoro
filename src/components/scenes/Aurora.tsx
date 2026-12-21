'use client';

import { useId } from 'react';
import { peaks, pineRow, ridge, sceneRoot, starField, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(23, 110, 560);
const RANGE_FAR = peaks(41, 720, 260, 16);
const RANGE_NEAR = peaks(43, 820, 170, 10);
const FOOT = ridge(47, 900, 60, 6);
const SPRUCE = pineRow(49, FOOT, 60, 140, 46, 0.65);

// Curtains: a wavy ribbon of vertical light. Each is drawn as a band between two wavy lines.
function curtain(y: number, amp: number, height: number, phase: number): string {
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= 16; i++) {
    const x = -200 + i * 125;
    const wave = Math.sin(i * 0.9 + phase) * amp + Math.sin(i * 0.37 + phase * 2) * amp * 0.5;
    top.push(`${x} ${y + wave - height}`);
    bottom.push(`${x} ${y + wave}`);
  }
  return `M ${top.join(' L ')} L ${bottom.reverse().join(' L ')} Z`;
}

const CURTAINS = [
  { d: curtain(420, 70, 260, 0), color: 'green', cls: 'scene-aurora-a' },
  { d: curtain(360, 90, 220, 2.1), color: 'violet', cls: 'scene-aurora-b' },
  { d: curtain(470, 50, 180, 4.2), color: 'green', cls: 'scene-aurora-b' },
] as const;

/** Aurora: faint green and violet curtains drifting slowly over moonlit snowy ridges. */
export function Aurora({ preview }: SceneProps) {
  const id = svgId(useId());
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#02050e" />
            <stop offset="0.5" stopColor="#07121f" />
            <stop offset="0.8" stopColor="#0c2131" />
            <stop offset="1" stopColor="#0f2838" />
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <g fill="#fff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.9} opacity={s.o * 0.7} />
          ))}
        </g>
      </Layer>

      {/* Each curtain is its own layer: the blur is drawn once, then only the layer's transform moves. */}
      {CURTAINS.map((c, i) => (
        <Layer key={i} bleed className={preview ? '' : c.cls}>
          <defs>
            {c.color === 'green' ? (
              <linearGradient id={`${id}c${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#4fbf9f" stopOpacity="0" />
                <stop offset="0.55" stopColor="#4fbf9f" stopOpacity="0.16" />
                <stop offset="0.92" stopColor="#7fd9a8" stopOpacity="0.38" />
                <stop offset="1" stopColor="#7fd9a8" stopOpacity="0" />
              </linearGradient>
            ) : (
              <linearGradient id={`${id}c${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8f7fd6" stopOpacity="0" />
                <stop offset="0.6" stopColor="#8f7fd6" stopOpacity="0.14" />
                <stop offset="0.95" stopColor="#b79ae0" stopOpacity="0.26" />
                <stop offset="1" stopColor="#b79ae0" stopOpacity="0" />
              </linearGradient>
            )}
            <filter id={`${id}soft${i}`} x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation={preview ? 8 : 14} />
            </filter>
          </defs>
          <path d={c.d} fill={`url(#${id}c${i})`} filter={`url(#${id}soft${i})`} />
        </Layer>
      ))}

      <Layer>
        <defs>
          <linearGradient id={`${id}snowFar`} x1="0" y1="0.4" x2="0" y2="1">
            <stop offset="0" stopColor="#4c5d72" />
            <stop offset="1" stopColor="#111d2c" />
          </linearGradient>
          <linearGradient id={`${id}snowNear`} x1="0" y1="0.55" x2="0" y2="1">
            <stop offset="0" stopColor="#56677c" />
            <stop offset="1" stopColor="#121e2d" />
          </linearGradient>
          <linearGradient id={`${id}shade`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#060f1b" stopOpacity="0" />
            <stop offset="1" stopColor="#060f1b" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <path d={RANGE_FAR} fill={`url(#${id}snowFar)`} opacity="0.75" />
        <path d={RANGE_FAR} fill={`url(#${id}shade)`} />
        <path d={RANGE_NEAR} fill={`url(#${id}snowNear)`} />
        <path d={RANGE_NEAR} fill={`url(#${id}shade)`} />
        <path d={FOOT.d} fill="#050b14" />
        <path d={SPRUCE} fill="#050b14" />
      </Layer>
      <Vignette strength={0.42} />
    </div>
  );
}

export const AuroraPreview = () => <Aurora preview />;
