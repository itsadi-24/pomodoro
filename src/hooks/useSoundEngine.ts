'use client';

import { useEffect } from 'react';
import { create } from 'zustand';
import { SOUND_IDS, useSettings, type SoundsSettings } from '@/stores/settings';
import { createSoundEngine, type SoundEngine } from '@/lib/sounds';
import { getAudioContext, onAudioUnlock } from '@/lib/chime';

/** The one engine, on the shared AudioContext. Created on the first user gesture that needs it. */
let engine: SoundEngine | null = null;

export const anySoundOn = (mix: SoundsSettings) => SOUND_IDS.some((id) => mix.channels[id]?.on);

interface SoundsStore {
  /** "Pause all" (by the user, or on a break): the mix stays as it is, but nothing plays. */
  paused: boolean;
  /** The engine exists, so channels that are on are actually playing (unless paused). */
  started: boolean;
  pauseAll: () => void;
  resumeAll: () => void;
}

/** Background-sound playback state. Not persisted: a reload starts unpaused. */
export const useSounds = create<SoundsStore>()((set) => ({
  paused: false,
  started: false,
  pauseAll: () => {
    engine?.pauseAll();
    set({ paused: true });
  },
  resumeAll: () => {
    engine?.resume();
    set({ paused: false });
  },
}));

/**
 * Creates the engine if needed and applies the saved mix. Call only from a user gesture (a sound
 * switch or slider, Resume, or unlockAudio): browsers don't let audio start otherwise.
 */
export function startSounds(): void {
  if (!engine) {
    const ctx = getAudioContext();
    if (!ctx) return;
    engine = createSoundEngine(ctx);
    if (useSounds.getState().paused) engine.pauseAll();
    useSounds.setState({ started: true });
  }
  engine.setMix(useSettings.getState().sounds);
}

/** Mount once: keeps the engine in step with settings.sounds and starts a saved mix on the first gesture. */
export function useSoundEngine(): void {
  useEffect(() => {
    // A mix saved from last time starts with the first Start / Space / Skip, not on page load.
    const offUnlock = onAudioUnlock(() => {
      if (!engine && anySoundOn(useSettings.getState().sounds)) startSounds();
    });
    const offSettings = useSettings.subscribe((s, prev) => {
      if (s.sounds !== prev.sounds) engine?.setMix(s.sounds);
    });
    return () => {
      offUnlock();
      offSettings();
      engine?.dispose();
      engine = null;
      useSounds.setState({ started: false });
    };
  }, []);
}
