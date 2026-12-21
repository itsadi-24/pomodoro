import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/lib/db';
import { usePlayer } from './player';

const p = () => usePlayer.getState();
const yt = (id: string) => p().addYouTube(`https://youtu.be/${id}abcdef`);

beforeEach(async () => {
  await db.tracks.clear();
  usePlayer.setState({ tracks: [], currentId: null, playing: false, errorIds: [], shuffle: false, repeat: 'all' });
});

async function three() {
  await yt('a');
  await yt('b');
  await yt('c');
  return p().tracks.map((t) => t.id);
}

describe('player store', () => {
  it('rejects invalid youtube links', async () => {
    expect(await p().addYouTube('nope')).toBe(false);
    expect(p().tracks).toHaveLength(0);
  });

  it('adds youtube tracks with increasing order and persists them', async () => {
    await three();
    expect(p().tracks.map((t) => t.order)).toEqual([1, 2, 3]);
    expect(await db.tracks.count()).toBe(3);
    usePlayer.setState({ tracks: [] });
    await p().load();
    expect(p().tracks).toHaveLength(3);
  });

  it('adds audio files and rejects others', async () => {
    const res = await p().addFiles([
      new File(['x'], 'song.mp3', { type: 'audio/mpeg' }),
      new File(['x'], 'pic.png', { type: 'image/png' }),
    ]);
    expect(res.rejected).toEqual(['pic.png']);
    expect(p().tracks.map((t) => t.title)).toEqual(['song']);
    expect(p().tracks[0].kind).toBe('file');
  });

  it('play with no tracks is a no-op; toggle plays the first track', async () => {
    p().play();
    expect(p().playing).toBe(false);
    const [a] = await three();
    p().toggle();
    expect(p().playing).toBe(true);
    expect(p().currentId).toBe(a);
    p().toggle();
    expect(p().playing).toBe(false);
  });

  it('next at last track stops with repeat off', async () => {
    const ids = await three();
    usePlayer.setState({ repeat: 'off' });
    p().play(ids[2]);
    p().next();
    expect(p().playing).toBe(false);
    expect(p().currentId).toBe(ids[2]);
  });

  it('next wraps with repeat all', async () => {
    const ids = await three();
    p().play(ids[2]);
    p().next();
    expect(p().currentId).toBe(ids[0]);
    expect(p().playing).toBe(true);
  });

  it('repeat one replays only when the track ended', async () => {
    const ids = await three();
    usePlayer.setState({ repeat: 'one' });
    p().play(ids[1]);
    p().next({ fromEnded: true });
    expect(p().currentId).toBe(ids[1]);
    p().next();
    expect(p().currentId).toBe(ids[2]);
  });

  it('skips errored tracks and stops when all errored', async () => {
    const ids = await three();
    p().play(ids[0]);
    p().markError(ids[1]);
    p().next();
    expect(p().currentId).toBe(ids[2]);
    p().markError(ids[0]);
    p().markError(ids[2]);
    p().next();
    expect(p().playing).toBe(false);
  });

  it('markError on the current track advances', async () => {
    const ids = await three();
    p().play(ids[0]);
    p().markError(ids[0]);
    p().next();
    expect(p().currentId).toBe(ids[1]);
  });

  it('shuffle picks a different non-errored track', async () => {
    const ids = await three();
    usePlayer.setState({ shuffle: true });
    p().markError(ids[2]);
    p().play(ids[0]);
    for (let i = 0; i < 10; i++) {
      const before = p().currentId;
      p().next();
      expect(p().currentId).not.toBe(before);
      expect(p().currentId).not.toBe(ids[2]);
    }
  });

  it('repeat all with a single track restarts it when it ends', async () => {
    await yt('a');
    const [a] = p().tracks.map((t) => t.id);
    p().play(a);
    const tick = p().restartTick;
    p().next({ fromEnded: true });
    expect(p().restartTick).toBe(tick + 1);
    expect(p().playing).toBe(true);
    expect(p().currentId).toBe(a);
  });

  it('new youtube tracks have an auto title that rename clears', async () => {
    const [a] = await three();
    expect(p().tracks[0].autoTitle).toBe(true);
    await p().rename(a, 'Mine');
    expect(p().tracks[0].autoTitle).toBe(false);
    expect((await db.tracks.get(a))?.autoTitle).toBe(false);
  });

  it('prev goes back, wrapping', async () => {
    const ids = await three();
    p().play(ids[0]);
    p().prev();
    expect(p().currentId).toBe(ids[2]);
    p().prev();
    expect(p().currentId).toBe(ids[1]);
  });

  it('remove advances when the current track is removed', async () => {
    const ids = await three();
    p().play(ids[1]);
    await p().remove(ids[1]);
    expect(p().tracks).toHaveLength(2);
    expect(p().currentId).toBe(ids[2]);
    expect(await db.tracks.count()).toBe(2);
    await p().remove(ids[2]);
    await p().remove(ids[0]);
    expect(p().currentId).toBeNull();
    expect(p().playing).toBe(false);
  });

  it('move swaps order and persists', async () => {
    const ids = await three();
    await p().move(ids[0], 1);
    expect(p().tracks.map((t) => t.id)).toEqual([ids[1], ids[0], ids[2]]);
    await p().move(ids[1], -1);
    expect(p().tracks.map((t) => t.id)).toEqual([ids[1], ids[0], ids[2]]);
    usePlayer.setState({ tracks: [] });
    await p().load();
    expect(p().tracks.map((t) => t.id)).toEqual([ids[1], ids[0], ids[2]]);
  });

  it('rename updates title', async () => {
    const [a] = await three();
    await p().rename(a, 'Lofi');
    expect(p().tracks[0].title).toBe('Lofi');
    expect((await db.tracks.get(a))?.title).toBe('Lofi');
  });

  it('clamps volume', () => {
    p().setVolume(3);
    expect(p().volume).toBe(1);
    p().setVolume(-1);
    expect(p().volume).toBe(0);
  });
});
