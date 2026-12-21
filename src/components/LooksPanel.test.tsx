import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { db } from '@/lib/db';
import { LooksPanel } from './LooksPanel';

// jsdom's Blob isn't accepted by Node's URL.createObjectURL.
vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test');
vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

beforeEach(async () => {
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
  await db.photos.clear();
});

describe('LooksPanel', () => {
  it('shows all fourteen scenes in order as a grid of cards', () => {
    render(<LooksPanel />);
    const cards = within(screen.getByRole('group', { name: 'Scenes' })).getAllByRole('button');
    expect(cards.map((c) => c.textContent)).toEqual([
      'Night sky',
      'Moonlit sea',
      'Snowfall',
      'Firefly meadow',
      'Misty peaks',
      'Desert stars',
      'Aurora',
      'Forest dusk',
      'Rain on window',
      'Dusk lake',
      'Floating lanterns',
      'Rainy city',
      'Blossom night',
      'Waterfall mist',
    ]);
    // Night sky is the default and the only one marked as chosen.
    expect(cards.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent)).toEqual(['Night sky']);
  });

  it('clicking a scene card sets the scene', () => {
    render(<LooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Dusk lake' }));
    expect(useSettings.getState().scene).toBe('sunset');
    expect(screen.getByRole('button', { name: 'Dusk lake' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Night sky' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('clicking Moonlit sea sets the scene to sea', () => {
    render(<LooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Moonlit sea' }));
    expect(useSettings.getState().scene).toBe('sea');
    expect(screen.getByRole('button', { name: 'Moonlit sea' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('clicking an accent swatch sets the accent', () => {
    render(<LooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Teal' }));
    expect(useSettings.getState().accent).toBe('teal');
  });

  it('selecting a new ambient effect updates settings', () => {
    render(<LooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'embers' }));
    expect(useSettings.getState().ambient).toBe('embers');
  });

  it('choosing Numbers only changes just the timer style', () => {
    render(<LooksPanel />);
    const before = { ...useSettings.getState() };
    fireEvent.click(screen.getByRole('button', { name: 'Numbers only' }));
    const after = useSettings.getState();
    expect(after.timerStyle).toBe('numbers');
    expect({ ...after, timerStyle: before.timerStyle }).toEqual(before);
  });

  it('the dim slider sets dim', () => {
    render(<LooksPanel />);
    fireEvent.change(screen.getByRole('slider', { name: 'Background dim' }), { target: { value: '0.5' } });
    expect(useSettings.getState().dim).toBe(0.5);
  });

  it('rejects non-image uploads inline', async () => {
    render(<LooksPanel />);
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByTestId('photo-input'), { target: { files: [file] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/notes\.txt/);
    expect(await db.photos.count()).toBe(0);
    expect(useSettings.getState().scene).toBe('night');
  });

  it('deleting the selected photo falls back to Night', async () => {
    await db.photos.put({ id: 'p1', name: 'lake.jpg', blob: new Blob(['x'], { type: 'image/jpeg' }), addedAt: 1 });
    useSettings.getState().set('scene', 'photo');
    useSettings.getState().set('photoId', 'p1');
    render(<LooksPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete photo lake.jpg' }));
    await waitFor(() => expect(useSettings.getState().scene).toBe('night'));
    expect(useSettings.getState().photoId).toBeNull();
    expect(await db.photos.count()).toBe(0);
  });
});
