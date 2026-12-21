'use client';

import { useId } from 'react';
import { H, rng, sceneRoot, starField, svgId, W, type SceneProps } from './art';
import { Layer, Vignette } from './Layer';

const STARS = starField(111, 55, 360);

interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  windows: { x: number; y: number; w: number; h: number; warm: boolean; o: number }[];
}

function makeSkyline(seed: number, baseY: number, minW: number, maxW: number, minH: number, maxH: number, density: number): Building[] {
  const r = rng(seed);
  const out: Building[] = [];
  let x = -20;
  while (x < W + 20) {
    const w = minW + r() * (maxW - minW);
    const h = minH + r() * (maxH - minH);
    const y = baseY - h;
    const windows: Building['windows'] = [];
    const cols = Math.floor((w - 14) / 14);
    const rows = Math.floor((h - 24) / 18);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (r() > density) continue;
        windows.push({
          x: x + 9 + col * 14,
          y: y + 14 + row * 18,
          w: 6,
          h: 8,
          warm: r() < 0.72,
          o: 0.22 + r() * 0.55,
        });
      }
    }
    out.push({ x, y, w, h, windows });
    x += w + (r() < 0.25 ? 6 + r() * 14 : -2);
  }
  return out;
}

const FAR_CITY = makeSkyline(112, H, 46, 98, 180, 420, 0.22);
const NEAR_CITY = makeSkyline(113, H, 58, 130, 120, 320, 0.28);

/** Rainy city: moody midnight skyline with warm distant apartment windows and soft horizon haze. */
export function City({ preview }: SceneProps) {
  const id = svgId(useId());
  return (
    <div className={sceneRoot}>
      <Layer>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="0.82">
            <stop offset="0" stopColor="#050814" />
            <stop offset="0.55" stopColor="#0e1730" />
            <stop offset="0.88" stopColor="#1b2646" />
            <stop offset="1" stopColor="#262f52" />
          </linearGradient>
          <linearGradient id={`${id}haze`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4c5c8a" stopOpacity="0" />
            <stop offset="0.65" stopColor="#35436e" stopOpacity="0.22" />
            <stop offset="1" stopColor="#080b18" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}sky)`} />
        <g fill="#dbe4ff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.75} opacity={s.o * 0.45} />
          ))}
        </g>
        {/* Distant skyline */}
        <g>
          {FAR_CITY.map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#0c1226" />
              {b.windows.map((win, j) => (
                <rect
                  key={j}
                  x={win.x}
                  y={win.y}
                  width={win.w}
                  height={win.h}
                  rx="1"
                  fill={win.warm ? '#f6c88a' : '#8fb7e8'}
                  opacity={win.o * 0.55}
                />
              ))}
            </g>
          ))}
        </g>
      </Layer>
      <Layer className={preview ? undefined : 'scene-mist'}>
        <rect x="-160" y="540" width={W + 320} height={460} fill={`url(#${id}haze)`} />
      </Layer>
      <Layer>
        {/* Near skyline */}
        <g>
          {NEAR_CITY.map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#070a18" />
              {b.windows.map((win, j) => (
                <rect
                  key={j}
                  x={win.x}
                  y={win.y}
                  width={win.w}
                  height={win.h}
                  rx="1"
                  fill={win.warm ? '#ffd291' : '#96c2f5'}
                  opacity={win.o * 0.85}
                />
              ))}
            </g>
          ))}
        </g>
      </Layer>
      <Vignette strength={0.42} />
    </div>
  );
}

export const CityPreview = () => <City preview />;
