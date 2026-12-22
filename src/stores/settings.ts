import { safeLocalStorage } from '@/lib/storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Durations } from '@/lib/types';

export type SceneId =
  | 'night' | 'aurora' | 'rain' | 'forest' | 'sunset'
  | 'sea' | 'snow' | 'fireflies' | 'peaks' | 'desert'
  | 'lanterns' | 'city' | 'cherry' | 'waterfall'
  | 'photo';
export type SoundId =
  | 'rain'
  | 'tent'
  | 'thunder'
  | 'waves'
  | 'waterfall'
  | 'wind'
  | 'fire'
  | 'forest'
  | 'night'
  | 'chimes'
  | 'fan'
  | 'pink'
  | 'brown'
  | 'white';
export const DRAWER_TABS = ['tasks', 'sounds', 'stats', 'looks', 'settings'] as const;
export type DrawerTab = (typeof DRAWER_TABS)[number];
export const SOUND_IDS: SoundId[] = [
  'rain',
  'tent',
  'thunder',
  'waves',
  'waterfall',
  'wind',
  'fire',
  'forest',
  'night',
  'chimes',
  'fan',
  'pink',
  'brown',
  'white',
];

export interface SoundsSettings {
  master: number;
  channels: Record<SoundId, { on: boolean; vol: number }>;
}

export interface Settings {
  durations: Durations;
  longEvery: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  chime: 'bell' | 'soft' | 'digital' | 'off';
  chimeVolume: number;
  notifications: boolean;
  dailyGoalMin: number;
  pauseMusicOnBreak: boolean;
  scene: SceneId;
  photoId: string | null;
  accent: 'blue' | 'violet' | 'teal' | 'lime' | 'coral' | 'amber';
  timerStyle: 'ring' | 'numbers';
  ambient: 'off' | 'motes' | 'stars' | 'rain' | 'snow' | 'petals' | 'embers';
  /** 0–0.8 */
  dim: number;
  focusMode: boolean;
  sounds: SoundsSettings;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
}

export const DEFAULT_SETTINGS: Settings = {
  durations: { focus: 25, short: 5, long: 15 },
  longEvery: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  chime: 'bell',
  chimeVolume: 0.6,
  notifications: false,
  dailyGoalMin: 120,
  pauseMusicOnBreak: false,
  scene: 'night',
  photoId: null,
  accent: 'violet',
  timerStyle: 'ring',
  ambient: 'motes',
  dim: 0.2,
  focusMode: true,
  sounds: {
    master: 0.7,
    channels: Object.fromEntries(SOUND_IDS.map((id) => [id, { on: false, vol: 0.5 }])) as SoundsSettings['channels'],
  },
  drawerOpen: false,
  drawerTab: 'tasks',
};

/** Defaults overlaid with a (possibly partial/old) settings object; nested durations and sounds are deep-merged. */
export function mergeSettings(partial: Partial<Settings> | undefined): Settings {
  const p = partial ?? {};
  const channels = {} as SoundsSettings['channels'];
  for (const id of SOUND_IDS) {
    channels[id] = { ...DEFAULT_SETTINGS.sounds.channels[id], ...(p.sounds?.channels?.[id] ?? {}) };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...p,
    // Saved before Today and Tasks merged, or junk: land on Tasks.
    drawerTab: DRAWER_TABS.find((t) => t === p.drawerTab) ?? DEFAULT_SETTINGS.drawerTab,
    durations: { ...DEFAULT_SETTINGS.durations, ...(p.durations ?? {}) },
    sounds: { master: p.sounds?.master ?? DEFAULT_SETTINGS.sounds.master, channels },
  };
}

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  replaceAll: (s: Settings) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<Settings>),
      replaceAll: (s) => set({ ...s }),
    }),
    {
      name: 'pomodoro-settings',
      storage: createJSONStorage(safeLocalStorage),
      partialize: (state): Settings => {
        const { set: _set, replaceAll: _replaceAll, ...settings } = state;
        void _set;
        void _replaceAll;
        return settings;
      },
      merge: (persisted, current) => {
        return { ...current, ...mergeSettings(persisted as Partial<Settings> | undefined) };
      },
    },
  ),
);
