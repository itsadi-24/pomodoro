'use client';

import { useId } from 'react';
import { pineRow, ridge, sceneRoot, svgId, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

// Five depths of forest; each nearer layer is darker, taller and less hazy.
const LAYERS = [
  { ground: ridge(61, 560, 60, 6), trees: [62, 40, 90, 26, 0.95], fill: '#2f3a4a' },
  { ground: ridge(63, 640, 70, 6), trees: [64, 60, 130, 32, 0.85], fill: '#232d3c' },
  { ground: ridge(65, 720, 80, 7), trees: [66, 90, 190, 42, 0.7], fill: '#18212d' },
  { ground: ridge(67, 820, 70, 6), trees: [68, 140, 280, 60, 0.55], fill: '#0f1620' },
  { ground: ridge(69, 940, 60, 5), trees: [70, 220, 420, 120, 0.4], fill: '#070b11' },
].map((l) => ({ ...l, path: `${l.ground.d} ${pineRow(l.trees[0], l.ground, l.trees[1], l.trees[2], l.trees[3], l.trees[4])}` }));

/** Forest dusk: layered pine silhouettes fading into mist under a late, slate-blue sky with a last warm trace. */
export function Forest({ preview }: SceneProps) {
  const id = svgId(useId());
  const mistGradient = (key: string) => (
    <defs>
      <linearGradient id={`${id}mist${key}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8e9ab0" stopOpacity="0" />
        <stop offset="0.5" stopColor="#8e9ab0" stopOpacity="0.16" />
        <stop offset="1" stopColor="#8e9ab0" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
  const mist = (i: number, key: string) => (
    <rect x="-200" y={LAYERS[i].ground.yAt(800) - 120} width="2000" height="220" fill={`url(#${id}mist${key})`} />
  );
  const trees = (i: number) => <path d={LAYERS[i].path} fill={LAYERS[i].fill} />;
  // Bands 1 and 3 drift, each as its own composited layer; bands 0 and 2 stay still.
  const drifting = (i: number, delay: string) => (
    <Layer bleed className={preview ? '' : 'scene-mist'} style={preview ? undefined : { animationDelay: delay }}>
      {mistGradient(String(i))}
      {mist(i, String(i))}
    </Layer>
  );
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.62">
            <stop offset="0" stopColor="#070b18" />
            <stop offset="0.45" stopColor="#141c2e" />
            <stop offset="0.8" stopColor="#2c3044" />
            <stop offset="1" stopColor="#4a4050" />
          </linearGradient>
          <radialGradient id={`${id}glow`} cx="0.35" cy="0.58" r="0.45">
            <stop offset="0" stopColor="#c9967a" stopOpacity="0.16" />
            <stop offset="1" stopColor="#c9967a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {mistGradient('a')}
        <rect width="1600" height="1000" fill={`url(#${id}sky)`} />
        <rect width="1600" height="1000" fill={`url(#${id}glow)`} />
        <circle cx="560" cy="520" r="2.4" fill="#f3e6d0" opacity="0.55" />
        <circle cx="1240" cy="180" r="1.6" fill="#fff" opacity="0.6" />
        <circle cx="1080" cy="120" r="1.2" fill="#fff" opacity="0.5" />
        {trees(0)}
        {mist(0, 'a')}
        {trees(1)}
      </Layer>
      {drifting(1, '0s')}
      <Layer>
        {mistGradient('b')}
        {trees(2)}
        {mist(2, 'b')}
        {trees(3)}
      </Layer>
      {drifting(3, '-19s')}
      <Layer>{trees(4)}</Layer>
      <Vignette strength={0.38} />
    </div>
  );
}

export const ForestPreview = () => <Forest preview />;
