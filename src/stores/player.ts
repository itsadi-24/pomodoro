import { safeLocalStorage } from '@/lib/storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { db, type Track } from '@/lib/db';
import { parseYouTubeUrl } from '@/lib/youtube';

type Repeat = 'all' | 'one' | 'off';

interface PlayerStore {
  tracks: Track[];
  currentId: string | null;
  playing: boolean;
  volume: number;
  shuffle: boolean;
  repeat: Repeat;
  showVideo: boolean;
  errorIds: string[];
  /** Bumped to make the engine restart the current track (repeat one). */
  restartTick: number;
  load: () => Promise<void>;
  addFiles: (files: File[]) => Promise<{ rejected: string[] }>;
  addYouTube: (url: string) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  move: (id: string, dir: -1 | 1) => Promise<void>;
  rename: (id: string, title: string) => Promise<void>;
  play: (id?: string) => void;
  pause: () => void;
  toggle: () => void;
  next: (opts?: { fromEnded?: boolean }) => void;
  prev: () => void;
  setVolume: (v: number) => void;
  setShuffle: (v: boolean) => void;
  setRepeat: (v: Repeat) => void;
  setShowVideo: (v: boolean) => void;
  markError: (id: string) => void;
}

const nextOrder = (tracks: Track[]) => tracks.reduce((m, t) => Math.max(m, t.order), 0) + 1;
const playable = (s: { tracks: Track[]; errorIds: string[] }) => s.tracks.filter((t) => !s.errorIds.includes(t.id));

export const usePlayer = create<PlayerStore>()(
  persist(
    (set, get) => ({
      tracks: [],
      currentId: null,
      playing: false,
      volume: 0.6,
      shuffle: false,
      repeat: 'all',
      showVideo: false,
      errorIds: [],
      restartTick: 0,

      load: async () => {
        const tracks = await db.tracks.orderBy('order').toArray();
        set((s) => ({ tracks, currentId: tracks.some((t) => t.id === s.currentId) ? s.currentId : null }));
      },

      addFiles: async (files) => {
        const rejected: string[] = [];
        let order = nextOrder(get().tracks);
        const added: Track[] = [];
        for (const f of files) {
          if (!f.type.startsWith('audio/')) {
            rejected.push(f.name);
            continue;
          }
          added.push({
            id: crypto.randomUUID(),
            kind: 'file',
            title: f.name.replace(/\.[^.]+$/, '') || f.name,
            order: order++,
            blob: f,
          });
        }
        if (added.length) {
          await db.tracks.bulkPut(added);
          set((s) => ({ tracks: [...s.tracks.filter((t) => !added.some((a) => a.id === t.id)), ...added] }));
        }
        return { rejected };
      },

      addYouTube: async (url) => {
        const parsed = parseYouTubeUrl(url);
        if (!parsed) return false;
        const track: Track = {
          id: crypto.randomUUID(),
          kind: 'youtube',
          title: parsed.videoId ? 'YouTube video' : 'YouTube playlist',
          order: nextOrder(get().tracks),
          youtube: parsed,
          autoTitle: true,
        };
        await db.tracks.put(track);
        set((s) => ({ tracks: [...s.tracks.filter((t) => t.id !== track.id), track] }));
        return true;
      },

      remove: async (id) => {
        const s = get();
        const idx = s.tracks.findIndex((t) => t.id === id);
        if (idx < 0) return;
        const tracks = s.tracks.filter((t) => t.id !== id);
        const errorIds = s.errorIds.filter((e) => e !== id);
        await db.tracks.delete(id);
        if (s.currentId !== id) {
          set({ tracks, errorIds });
          return;
        }
        const ordered = [...tracks.slice(idx), ...tracks.slice(0, idx)];
        const succ = ordered.find((t) => !errorIds.includes(t.id));
        set({
          tracks,
          errorIds,
          currentId: succ?.id ?? null,
          playing: s.playing && !!succ,
        });
      },

      move: async (id, dir) => {
        const tracks = [...get().tracks];
        const i = tracks.findIndex((t) => t.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= tracks.length) return;
        [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
        const reordered = tracks.map((t, n) => ({ ...t, order: n + 1 }));
        await db.tracks.bulkPut(reordered);
        set({ tracks: reordered });
      },

      rename: async (id, title) => {
        await db.tracks.update(id, { title, autoTitle: false });
        set((s) => ({ tracks: s.tracks.map((t) => (t.id === id ? { ...t, title, autoTitle: false } : t)) }));
      },

      play: (id) => {
        const s = get();
        if (!s.tracks.length) return;
        const target = id ?? s.currentId ?? playable(s)[0]?.id;
        if (!target || !s.tracks.some((t) => t.id === target)) return;
        set({
          currentId: target,
          playing: true,
          // Picking an errored track by hand gives it another chance.
          errorIds: id ? s.errorIds.filter((e) => e !== id) : s.errorIds,
        });
      },

      pause: () => set({ playing: false }),

      toggle: () => {
        const s = get();
        if (s.playing) set({ playing: false });
        else get().play();
      },

      next: (opts) => {
        const s = get();
        const ok = playable(s);
        const stop = () => set({ playing: false });
        if (!ok.length) return stop();
        const cur = s.currentId;
        if (opts?.fromEnded && s.repeat === 'one' && cur && ok.some((t) => t.id === cur)) {
          return set((x) => ({ playing: true, restartTick: x.restartTick + 1 }));
        }
        if (s.shuffle) {
          const others = ok.filter((t) => t.id !== cur);
          if (!others.length) {
            if (cur && s.repeat !== 'off' && ok.some((t) => t.id === cur)) {
              return set((x) => ({ playing: true, restartTick: x.restartTick + 1 }));
            }
            return stop();
          }
          return set({ currentId: others[Math.floor(Math.random() * others.length)].id, playing: true });
        }
        const idx = s.tracks.findIndex((t) => t.id === cur);
        for (let k = 1; k <= s.tracks.length; k++) {
          const at = idx + k;
          if (at >= s.tracks.length && s.repeat === 'off' && idx >= 0) return stop();
          const t = s.tracks[at % s.tracks.length];
          if (!s.errorIds.includes(t.id)) {
            // Same track again (single playable track, repeat all): restart it explicitly.
            return set((x) => ({ currentId: t.id, playing: true, restartTick: t.id === cur ? x.restartTick + 1 : x.restartTick }));
          }
        }
        stop();
      },

      prev: () => {
        const s = get();
        const n = s.tracks.length;
        if (!n) return;
        const idx = s.tracks.findIndex((t) => t.id === s.currentId);
        for (let k = 1; k <= n; k++) {
          const t = s.tracks[(((idx < 0 ? 0 : idx) - k) % n + n) % n];
          if (!s.errorIds.includes(t.id)) return set({ currentId: t.id, playing: true });
        }
      },

      setVolume: (v) => set({ volume: Math.min(1, Math.max(0, v)) }),
      setShuffle: (shuffle) => set({ shuffle }),
      setRepeat: (repeat) => set({ repeat }),
      setShowVideo: (showVideo) => set({ showVideo }),
      markError: (id) => set((s) => (s.errorIds.includes(id) ? s : { errorIds: [...s.errorIds, id] })),
    }),
    {
      name: 'pomodoro-player',
      storage: createJSONStorage(safeLocalStorage),
      partialize: (s) => ({ volume: s.volume, shuffle: s.shuffle, repeat: s.repeat }),
    },
  ),
);
