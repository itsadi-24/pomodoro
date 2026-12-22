'use client';

import { memo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Link2, Pause, Pencil, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Trash2, Upload, Video, Volume2, CirclePlay, Music2 } from 'lucide-react';
import { usePlayer } from '@/stores/player';

const iconBtn = 'ring-focus grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text disabled:opacity-30';

/** Playlist, transport, volume and the add-music controls. */
export const MusicPanel = memo(function MusicPanel() {
  const p = usePlayer();
  const fileInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    try {
      const { rejected } = await p.addFiles(files);
      setMessage(rejected.length ? `Only audio files can be added. Skipped: ${rejected.join(', ')}` : null);
    } catch {
      setMessage('Something went wrong saving — your browser storage may be full.');
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void addFiles([...e.dataTransfer.files]);
  };

  const submitUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    if (await p.addYouTube(url)) {
      setUrl('');
      setMessage(null);
    } else {
      setMessage("That doesn't look like a YouTube link");
    }
  };

  const current = p.tracks.find((t) => t.id === p.currentId);
  const nextRepeat = { all: 'one', one: 'off', off: 'all' } as const;

  return (
    <div className="flex flex-col gap-4 text-sm text-muted" onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
      <h3 className="font-serif text-xl font-medium leading-none text-text">Music</h3>
      <div className="flex items-center justify-center gap-2">
        <button onClick={() => p.setShuffle(!p.shuffle)} className={`${iconBtn} ${p.shuffle ? 'text-[var(--accent)]' : ''}`} aria-label="Shuffle" aria-pressed={p.shuffle} title="Shuffle">
          <Shuffle className="size-4" />
        </button>
        <button onClick={p.prev} disabled={!p.tracks.length} className={iconBtn} aria-label="Previous track"><SkipBack className="size-4" /></button>
        <button
          onClick={p.toggle}
          disabled={!p.tracks.length}
          aria-label={p.playing ? 'Pause music' : 'Play music'}
          className="ring-focus grid size-11 place-items-center rounded-full bg-[var(--accent)] text-[#120e26] transition hover:brightness-110 disabled:bg-white/[0.06] disabled:text-faint"
        >
          {p.playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <button onClick={() => p.next()} disabled={!p.tracks.length} className={iconBtn} aria-label="Next track"><SkipForward className="size-4" /></button>
        <button onClick={() => p.setRepeat(nextRepeat[p.repeat])} className={`${iconBtn} ${p.repeat !== 'off' ? 'text-[var(--accent)]' : ''}`} aria-label={`Repeat: ${p.repeat}`} title={`Repeat: ${p.repeat}`}>
          {p.repeat === 'one' ? <Repeat1 className="size-4" /> : <Repeat className="size-4" />}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <Volume2 className="size-4 shrink-0 text-muted" />
        <input
          type="range" min={0} max={1} step={0.01} value={p.volume}
          onChange={(e) => p.setVolume(Number(e.target.value))}
          aria-label="Volume" className="h-1 flex-1 accent-[var(--accent)]"
        />
        <button onClick={() => p.setShowVideo(!p.showVideo)} className={`${iconBtn} ${p.showVideo ? 'text-[var(--accent)]' : ''}`} aria-label="Show YouTube video" aria-pressed={p.showVideo} title="Show YouTube video">
          <Video className="size-4" />
        </button>
      </div>

      <form onSubmit={submitUrl} className="flex gap-2">
        <label className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a YouTube link"
            aria-label="YouTube link"
            className="h-10 w-full rounded-full border border-hairline bg-white/[0.04] pl-9 pr-3 text-text placeholder:text-faint focus:border-[var(--accent)] focus:outline-none"
          />
        </label>
        <button type="submit" className="ring-focus h-10 rounded-full border border-hairline bg-white/[0.04] px-4 text-muted transition hover:bg-white/[0.08] hover:text-text">Add</button>
      </form>

      <button
        onClick={() => fileInput.current?.click()}
        className={`flex items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 transition ${dragging ? 'border-[var(--accent)] bg-white/[0.08]' : 'border-white/15 hover:bg-white/[0.04]'}`}
      >
        <Upload className="size-4" /> Upload audio or drop files here
      </button>
      <input
        ref={fileInput} type="file" accept="audio/*" multiple hidden aria-label="Upload audio files"
        onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ''; }}
      />

      {message && <p role="alert" className="text-sm text-[#fb7185]">{message}</p>}

      {p.tracks.length === 0 ? (
        <p className="text-center text-xs text-faint">Your tracks will show up here.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {p.tracks.map((t, i) => {
            const isCurrent = t.id === p.currentId;
            const errored = p.errorIds.includes(t.id);
            return (
              <li key={t.id} className={`flex items-center gap-1 rounded-xl px-2 py-1 ${isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'}`}>
                <button onClick={() => (isCurrent && p.playing ? p.pause() : p.play(t.id))} className={iconBtn} aria-label={isCurrent && p.playing ? `Pause ${t.title}` : `Play ${t.title}`}>
                  {isCurrent && p.playing ? <Pause className="size-4" /> : t.kind === 'youtube' ? <CirclePlay className="size-4" /> : <Music2 className="size-4" />}
                </button>
                {editing === t.id ? (
                  <input
                    autoFocus defaultValue={t.title} aria-label="Track title"
                    onBlur={(e) => { const v = e.target.value.trim(); if (v) void p.rename(t.id, v); setEditing(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(null); }}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-hairline bg-transparent px-2 text-text focus:outline-none"
                  />
                ) : (
                  <span className={`min-w-0 flex-1 truncate ${errored ? 'text-faint line-through' : isCurrent ? 'text-text' : ''}`} title={errored ? "This track couldn't be played" : t.title}>
                    {t.title}
                  </span>
                )}
                <button onClick={() => setEditing(t.id)} className={iconBtn} aria-label={`Rename ${t.title}`}><Pencil className="size-3.5" /></button>
                <button onClick={() => void p.move(t.id, -1)} disabled={i === 0} className={iconBtn} aria-label={`Move ${t.title} up`}><ChevronUp className="size-4" /></button>
                <button onClick={() => void p.move(t.id, 1)} disabled={i === p.tracks.length - 1} className={iconBtn} aria-label={`Move ${t.title} down`}><ChevronDown className="size-4" /></button>
                <button onClick={() => void p.remove(t.id)} className={iconBtn} aria-label={`Remove ${t.title}`}><Trash2 className="size-4" /></button>
              </li>
            );
          })}
        </ul>
      )}
      {current && <p className="sr-only" aria-live="polite">{p.playing ? 'Playing' : 'Paused'}: {current.title}</p>}
    </div>
  );
});
