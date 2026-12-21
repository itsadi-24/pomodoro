'use client';

import { useEffect } from 'react';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { usePlayer } from '@/stores/player';
import { anySoundOn, useSounds } from '@/hooks/useSoundEngine';

/**
 * "Pause sound on breaks": pause music and background sounds when a break starts running, and
 * resume each when focus starts again, but only the ones this paused. If the user pauses or
 * resumes the sounds themselves in between, their choice stands and focus doesn't resume them.
 */
export function usePauseMusicOnBreak(): void {
  useEffect(() => {
    let musicPausedByUs = false;
    let soundsPausedByUs = false;
    let ourChange = false;
    const offSounds = useSounds.subscribe((s, p) => {
      if (!ourChange && s.paused !== p.paused) soundsPausedByUs = false;
    });
    let prev = { mode: useTimer.getState().mode, status: useTimer.getState().status };
    const offTimer = useTimer.subscribe((s) => {
      const started = s.status === 'running' && (prev.status !== 'running' || prev.mode !== s.mode);
      prev = { mode: s.mode, status: s.status };
      if (!started) return;
      const player = usePlayer.getState();
      const sounds = useSounds.getState();
      if (s.mode !== 'focus') {
        const settings = useSettings.getState();
        if (!settings.pauseMusicOnBreak) return;
        if (player.playing) {
          player.pause();
          musicPausedByUs = true;
        }
        if (sounds.started && !sounds.paused && anySoundOn(settings.sounds)) {
          ourChange = true;
          sounds.pauseAll();
          ourChange = false;
          soundsPausedByUs = true;
        }
        return;
      }
      if (musicPausedByUs) {
        musicPausedByUs = false;
        if (!player.playing) player.play();
      }
      if (soundsPausedByUs) {
        soundsPausedByUs = false;
        if (sounds.paused) {
          ourChange = true;
          sounds.resumeAll();
          ourChange = false;
        }
      }
    });
    return () => {
      offSounds();
      offTimer();
    };
  }, []);
}
