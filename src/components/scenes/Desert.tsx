'use client';

import { useId } from 'react';
import { ridge, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(131, 300, 700);
// A faint band of dense, tiny stars across the sky (the Milky Way), seeded along a diagonal.
const BAND = (() => {
  const r = rng(137);
  return Array.from({ length: 260 }, () => {
    const u = r();
    const off = (r() + r() + r() - 1.5) * 90;
    return { x: -100 + u * (W + 200), y: 80 + u * 380 + off, r: 0.4 + Math.pow(r(), 3) * 0.9, o: 0.15 + r() * 0.4 };
  });
})();
const DUNE_FAR = ridge(141, 720, 90, 6);
const DUNE_MID = ridge(143, 810, 150, 4);
const DUNE_NEAR = ridge(151, 920, 170, 3);

/** Desert stars: dense, softly twinkling stars over quiet dunes, with a rare slow shooting star. */
export function Desert({ preview }: SceneProps) {
  const id = svgId(useId());
  const twinkle = (group: number) =>
    STARS.filter((_, i) => i % 4 === 0 && (i / 4) % 2 === group).map((s, i) => (
      <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
    ));
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.8">
            <stop offset="0" stopColor="#02030c" />
            <stop offset="0.55" stopColor="#080c22" />
            <stop offset="0.85" stopColor="#141533" />
            <stop offset="1" stopColor="#241d3a" />
          </linearGradient>
          <linearGradient id={`${id}band`} x1="0" y1="0" x2="1" y2="0.55">
            <stop offset="0" stopColor="#8f96c8" stopOpacity="0" />
            <stop offset="0.5" stopColor="#8f96c8" stopOpacity="0.07" />
            <stop offset="1" stopColor="#8f96c8" stopOpacity="0" />
          </linearGradient>
          <filter id={`${id}soft`} x="-10%" y="-50%" width="120%" height="200%">
            <feGaussianBlur stdDeviation="40" />
          </filter>
          {/* Dunes: crests catch a little starlight, the hollows fall into shade. */}
          <linearGradient id={`${id}far`} x1="0" y1="0.6" x2="0" y2="0.85">
            <stop offset="0" stopColor="#2e2644" />
            <stop offset="1" stopColor="#17132b" />
          </linearGradient>
          <linearGradient id={`${id}mid`} x1="0" y1="0.68" x2="0.3" y2="0.95">
            <stop offset="0" stopColor="#201a33" />
            <stop offset="1" stopColor="#0d0b1b" />
          </linearGradient>
          <linearGradient id={`${id}near`} x1="0.2" y1="0.8" x2="0" y2="1">
            <stop offset="0" stopColor="#120f22" />
            <stop offset="1" stopColor="#05040c" />
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <path d="M -200 260 L 1800 -60 L 1800 380 L -200 700 Z" fill={`url(#${id}band)`} filter={`url(#${id}soft)`} />
        <g fill="#e6e9ff">
          {BAND.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
          ))}
          {STARS.map((s, i) => (i % 4 ? <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.9} opacity={s.o * 0.8} /> : null))}
        </g>
      </Layer>
      {/* Every fourth star twinkles: two groups fading out of step, each its own composited layer. */}
      <Layer className={preview ? '' : 'scene-twinkle'} style={preview ? undefined : { animationDuration: '5.5s' }}>
        <g fill="#fff">{twinkle(0)}</g>
      </Layer>
      <Layer className={preview ? '' : 'scene-twinkle'} style={preview ? undefined : { animationDelay: '-3s', animationDuration: '7.5s' }}>
        <g fill="#fff">{twinkle(1)}</g>
      </Layer>
      {/*
        One shooting star: a thin streak in the upper left, away from the timer, once every ~25 s and
        about 1 s visible. It is placed on the viewport (not the viewBox) so wide screens that crop the
        top of the art still show it. The outer box carries the animation, the inner one the angle.
      */}
      {!preview && (
        <div className="scene-shoot absolute left-[7%] top-[12%]">
          <div
            className="h-[1.5px] w-[clamp(110px,10vw,180px)] origin-left rounded-full"
            style={{ transform: 'rotate(18deg)', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(242,244,255,0.85))' }}
          />
        </div>
      )}
      <Layer>
        <defs>
          {/* Starlight from the upper left: each dune's left faces a touch lighter than its right. */}
          <linearGradient id={`${id}side`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3a3058" stopOpacity="0.22" />
            <stop offset="0.5" stopColor="#3a3058" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path d={DUNE_FAR.d} fill={`url(#${id}far)`} />
        <path d={DUNE_FAR.d} fill={`url(#${id}side)`} />
        <path d={DUNE_MID.d} fill={`url(#${id}mid)`} />
        <path d={DUNE_MID.d} fill={`url(#${id}side)`} />
        <path d={DUNE_NEAR.d} fill={`url(#${id}near)`} />
      </Layer>
      <Vignette strength={0.38} />
    </div>
  );
}

export const DesertPreview = () => <Desert preview />;
