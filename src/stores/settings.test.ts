import { describe, it, expect } from 'vitest';
import { mergeSettings, useSettings } from '@/stores/settings';

describe('settings', () => {
  it('settingsMergeFillsNewKeys', async () => {
    localStorage.setItem(
      'pomodoro-settings',
      JSON.stringify({ state: { scene: 'sunset', durations: { focus: 30 }, sounds: { channels: { rain: { on: true, vol: 0.3 } } } }, version: 0 }),
    );
    await useSettings.persist.rehydrate();
    const s = useSettings.getState();
    expect(s.scene).toBe('sunset');
    expect(s.focusMode).toBe(true);
    expect(s.drawerTab).toBe('tasks');
    expect(s.sounds.master).toBe(0.7);
    expect(s.durations).toEqual({ focus: 30, short: 5, long: 15 });
    expect(s.sounds.channels.rain).toEqual({ on: true, vol: 0.3 });
    for (const id of ['tent', 'thunder', 'waves', 'waterfall', 'wind', 'fire', 'forest', 'night', 'chimes', 'fan', 'pink', 'brown', 'white'] as const) {
      expect(s.sounds.channels[id]).toEqual({ on: false, vol: 0.5 });
    }
  });

  it('sends the removed Today tab, or an unknown one, to Tasks and keeps the others', () => {
    const tab = (drawerTab: string) => mergeSettings({ drawerTab } as unknown as Parameters<typeof mergeSettings>[0]).drawerTab;
    expect([tab('today'), tab('nope'), tab('stats')]).toEqual(['tasks', 'tasks', 'stats']);
  });
});
