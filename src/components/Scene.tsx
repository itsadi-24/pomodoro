'use client';

import type { ComponentType } from 'react';
import { useSettings, type Settings } from '@/stores/settings';
import { Night, NightPreview } from './scenes/Night';
import { Sea, SeaPreview } from './scenes/Sea';
import { Snow, SnowPreview } from './scenes/Snow';
import { Fireflies, FirefliesPreview } from './scenes/Fireflies';
import { Peaks, PeaksPreview } from './scenes/Peaks';
import { Desert, DesertPreview } from './scenes/Desert';
import { Aurora, AuroraPreview } from './scenes/Aurora';
import { Forest, ForestPreview } from './scenes/Forest';
import { Rain, RainPreview } from './scenes/Rain';
import { Sunset, SunsetPreview } from './scenes/Sunset';
import { Lanterns, LanternsPreview } from './scenes/Lanterns';
import { City, CityPreview } from './scenes/City';
import { Cherry, CherryPreview } from './scenes/Cherry';
import { Waterfall, WaterfallPreview } from './scenes/Waterfall';
import { PhotoScene } from './scenes/PhotoScene';

type DrawnScene = Exclude<Settings['scene'], 'photo'>;

/** Every drawn scene, in the order the Looks tab shows them. */
export const SCENES: { id: DrawnScene; label: string; Full: ComponentType; Preview: ComponentType }[] = [
  { id: 'night', label: 'Night sky', Full: Night, Preview: NightPreview },
  { id: 'sea', label: 'Moonlit sea', Full: Sea, Preview: SeaPreview },
  { id: 'snow', label: 'Snowfall', Full: Snow, Preview: SnowPreview },
  { id: 'fireflies', label: 'Firefly meadow', Full: Fireflies, Preview: FirefliesPreview },
  { id: 'peaks', label: 'Misty peaks', Full: Peaks, Preview: PeaksPreview },
  { id: 'desert', label: 'Desert stars', Full: Desert, Preview: DesertPreview },
  { id: 'aurora', label: 'Aurora', Full: Aurora, Preview: AuroraPreview },
  { id: 'forest', label: 'Forest dusk', Full: Forest, Preview: ForestPreview },
  { id: 'rain', label: 'Rain on window', Full: Rain, Preview: RainPreview },
  { id: 'sunset', label: 'Dusk lake', Full: Sunset, Preview: SunsetPreview },
  { id: 'lanterns', label: 'Floating lanterns', Full: Lanterns, Preview: LanternsPreview },
  { id: 'city', label: 'Rainy city', Full: City, Preview: CityPreview },
  { id: 'cherry', label: 'Blossom night', Full: Cherry, Preview: CherryPreview },
  { id: 'waterfall', label: 'Waterfall mist', Full: Waterfall, Preview: WaterfallPreview },
];

/** The chosen background scene, filling its (fixed, full-viewport) parent. */
export function Scene() {
  const scene = useSettings((s) => s.scene);
  const photoId = useSettings((s) => s.photoId);
  if (scene === 'photo') return <PhotoScene photoId={photoId} />;
  const Full = (SCENES.find((s) => s.id === scene) ?? SCENES[0]).Full;
  return <Full />;
}
