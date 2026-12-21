'use client';

import { useId } from 'react';
import { H, pine, ridge, sceneRoot, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const LEFT_CLIFF = ridge(131, 560, 120, 7);
const RIGHT_CLIFF = ridge(132, 580, 110, 7);

const TREES = [
  pine(90, 560, 145),
  pine(165, 590, 110),
  pine(250, 575, 130),
  pine(1355, 575, 135),
  pine(1445, 600, 115),
  pine(1520, 555, 155),
].join(' ');

/** Waterfall mist: deep forest-teal twilight gorge with a softly glowing cascading fall and rising mist. */
export function Waterfall({ preview }: SceneProps) {
  const id = svgId(useId());
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.72">
            <stop offset="0" stopColor="#040d14" />
            <stop offset="0.52" stopColor="#0a2029" />
            <stop offset="1" stopColor="#12363d" />
          </linearGradient>
          <linearGradient id={`${id}fall`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9be2e2" stopOpacity="0.45" />
            <stop offset="0.45" stopColor="#c5f1ef" stopOpacity="0.32" />
            <stop offset="1" stopColor="#d9f9f6" stopOpacity="0.08" />
          </linearGradient>
          <radialGradient id={`${id}mist`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#b8f0ec" stopOpacity="0.28" />
            <stop offset="0.55" stopColor="#5fb5b2" stopOpacity="0.1" />
            <stop offset="1" stopColor="#12363d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}sky)`} />
        {/* Far gorge cliffs framing the central waterfall */}
        <path d={LEFT_CLIFF.d} fill="#0a1c22" opacity="0.75" />
        <path d={RIGHT_CLIFF.d} fill="#08161b" opacity="0.85" />
        <path d="M -40 420 L 660 455 L 700 1000 L -40 1000 Z" fill="#07151a" />
        <path d="M 1640 435 L 940 455 L 900 1000 L 1640 1000 Z" fill="#061217" />
        <path d={TREES} fill="#051115" />
        {/* Cascading waterfall veil */}
        <rect x="705" y="455" width="190" height="445" fill={`url(#${id}fall)`} rx="18" />
        <g stroke="#d5f7f5" strokeLinecap="round" opacity="0.28">
          <line x1="742" y1="465" x2="736" y2="850" strokeWidth="3" />
          <line x1="780" y1="460" x2="778" y2="875" strokeWidth="5" />
          <line x1="818" y1="465" x2="822" y2="865" strokeWidth="4" />
          <line x1="855" y1="470" x2="862" y2="840" strokeWidth="2.5" />
        </g>
        {/* Plunge pool */}
        <rect x="0" y="845" width={W} height={155} fill="#061419" />
      </Layer>
      <Layer className={preview ? undefined : 'scene-mist'}>
        <ellipse cx="800" cy="835" rx="460" ry="110" fill={`url(#${id}mist)`} />
      </Layer>
      <Vignette strength={0.4} />
    </div>
  );
}

export const WaterfallPreview = () => <Waterfall preview />;
