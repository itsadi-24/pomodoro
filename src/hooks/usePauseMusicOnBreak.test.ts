import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useTimer } from '@/stores/timer';
import { usePlayer } from '@/stores/player';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { useSounds } from './useSoundEngine';
import { usePauseMusicOnBreak } from './usePauseMusicOnBreak';

const track = { id: 't', kind: 'youtube' as const, title: 't', order: 1 };

beforeEach(() => {
  useSettings.getState().replaceAll({ ...DEFAULT_SETTINGS, pauseMusicOnBreak: true });
  useTimer.setState({ mode: 'focus', status: 'idle' });
  usePlayer.setState({ tracks: [track], currentId: 't', playing: true });
  useSounds.setState({ started: true, paused: false });
});

const rainOn = () =>
  useSettings.getState().set('sounds', {
    ...DEFAULT_SETTINGS.sounds,
    channels: { ...DEFAULT_SETTINGS.sounds.channels, rain: { on: true, vol: 0.5 } },
  });

describe('usePauseMusicOnBreak', () => {
  it('pauses on break start and resumes when focus starts', () => {
    renderHook(() => usePauseMusicOnBreak());
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(usePlayer.getState().playing).toBe(false);
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(usePlayer.getState().playing).toBe(true);
  });

  it('does nothing when the setting is off or music was not playing', () => {
    renderHook(() => usePauseMusicOnBreak());
    useSettings.getState().set('pauseMusicOnBreak', false);
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(usePlayer.getState().playing).toBe(true);
    useTimer.setState({ mode: 'focus', status: 'running' });
    usePlayer.setState({ playing: false });
    useSettings.getState().set('pauseMusicOnBreak', true);
    useTimer.setState({ mode: 'long', status: 'running' });
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(usePlayer.getState().playing).toBe(false);
  });

  it('pauses background sounds on break start and resumes them when focus starts', () => {
    rainOn();
    renderHook(() => usePauseMusicOnBreak());
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(useSounds.getState().paused).toBe(false);
  });

  it('leaves sounds alone when the setting is off, none are on, or the user paused them', () => {
    renderHook(() => usePauseMusicOnBreak());
    // Nothing on: nothing to pause.
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(useSounds.getState().paused).toBe(false);
    useTimer.setState({ mode: 'focus', status: 'running' });

    // Setting off.
    rainOn();
    useSettings.getState().set('pauseMusicOnBreak', false);
    useTimer.setState({ mode: 'long', status: 'running' });
    expect(useSounds.getState().paused).toBe(false);
    useTimer.setState({ mode: 'focus', status: 'running' });

    // Paused by the user before the break: focus doesn't resume them.
    useSettings.getState().set('pauseMusicOnBreak', true);
    useSounds.getState().pauseAll();
    useTimer.setState({ mode: 'short', status: 'running' });
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
  });

  it('music and sounds are tracked separately', () => {
    rainOn();
    renderHook(() => usePauseMusicOnBreak());
    usePlayer.setState({ playing: false });
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(useSounds.getState().paused).toBe(false);
    expect(usePlayer.getState().playing).toBe(false);
  });

  it('a manual pause during the break wins: focus start does not resume it', () => {
    rainOn();
    renderHook(() => usePauseMusicOnBreak());
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
    // The user resumes, then pauses again themselves, during the break.
    useSounds.getState().resumeAll();
    useSounds.getState().pauseAll();
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
  });

  it('a manual resume during the break also ends the auto-pause (nothing to resume later)', () => {
    rainOn();
    renderHook(() => usePauseMusicOnBreak());
    useTimer.setState({ mode: 'short', status: 'running' });
    useSounds.getState().resumeAll();
    useTimer.setState({ mode: 'focus', status: 'running' });
    expect(useSounds.getState().paused).toBe(false);
    // The next break pauses afresh.
    useTimer.setState({ mode: 'short', status: 'running' });
    expect(useSounds.getState().paused).toBe(true);
  });
});
