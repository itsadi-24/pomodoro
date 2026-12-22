import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { useSounds } from '@/hooks/useSoundEngine';
import { SoundsPanel } from './SoundsPanel';

beforeEach(() => {
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
  useSounds.setState({ paused: false, started: true });
});

describe('SoundsPanel', () => {
  it('lists all fourteen sounds, each a switch, with a volume only while it is on, and the honest note', () => {
    render(<SoundsPanel />);
    for (const name of [
      'Rain',
      'Rain on tent',
      'Thunder',
      'Waves',
      'Waterfall',
      'Wind',
      'Fire',
      'Forest',
      'Night',
      'Wind chimes',
      'Fan',
      'Pink noise',
      'Brown noise',
      'White noise',
    ]) {
      expect(screen.getByRole('switch', { name })).toHaveProperty('ariaChecked', 'false');
      expect(screen.queryByRole('slider', { name: `${name} volume` })).toBeNull();
      fireEvent.click(screen.getByRole('switch', { name }));
      expect(screen.getByRole('slider', { name: `${name} volume` })).toBeTruthy();
    }
    expect(screen.getByRole('slider', { name: 'Master volume' })).toBeTruthy();
    expect(screen.getByText('Real ambient recordings & in-browser noise')).toBeTruthy();
  });

  it('switches and sliders update the saved mix', () => {
    render(<SoundsPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Waves' }));
    expect(useSettings.getState().sounds.channels.waves.on).toBe(true);
    fireEvent.change(screen.getByRole('slider', { name: 'Waves volume' }), { target: { value: '0.8' } });
    expect(useSettings.getState().sounds.channels.waves.vol).toBe(0.8);
    fireEvent.change(screen.getByRole('slider', { name: 'Master volume' }), { target: { value: '0.3' } });
    expect(useSettings.getState().sounds.master).toBe(0.3);
    // Other channels keep their values.
    expect(useSettings.getState().sounds.channels.rain).toEqual({ on: false, vol: 0.5 });
  });

  it('Pause all and Resume toggle the paused state; turning a sound on resumes', () => {
    render(<SoundsPanel />);
    expect((screen.getByRole('button', { name: 'Pause all' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('switch', { name: 'Rain' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause all' }));
    expect(useSounds.getState().paused).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(useSounds.getState().paused).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Pause all' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Fire' }));
    expect(useSounds.getState().paused).toBe(false);
  });

  it('offers Play for a saved mix that has not started yet (it waits for a gesture)', () => {
    useSounds.setState({ started: false });
    useSettings.getState().set('sounds', {
      ...DEFAULT_SETTINGS.sounds,
      channels: { ...DEFAULT_SETTINGS.sounds.channels, wind: { on: true, vol: 0.4 } },
    });
    render(<SoundsPanel />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
});
