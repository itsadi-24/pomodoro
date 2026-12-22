'use client';

import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ImagePlus, X } from 'lucide-react';
import { useSettings, type Settings } from '@/stores/settings';
import { db, type Photo } from '@/lib/db';
import { ACCENTS } from '@/lib/accents';
import { SCENES } from './Scene';

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h3 className="font-serif text-lg font-medium leading-none text-text">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The accent check mark on the chosen card. */
function CheckBadge() {
  return (
    <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--accent)] text-black/80 shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
      <Check className="size-3" strokeWidth={3} aria-hidden />
    </span>
  );
}

/** Stored photos with object URLs for thumbnails; URLs are revoked on reload and on unmount. */
function usePhotos() {
  const [photos, setPhotos] = useState<(Photo & { url: string })[]>([]);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let urls: string[] = [];
    void db.photos.toArray().then((list) => {
      if (cancelled) return;
      const withUrls = list.sort((a, b) => a.addedAt - b.addedAt).map((p) => ({ ...p, url: URL.createObjectURL(p.blob) }));
      urls = withUrls.map((p) => p.url);
      setPhotos(withUrls);
    });
    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return [photos, reload] as const;
}

/** Timer style, background scene or photo, accent colour, ambient particles and dim. */
export const LooksPanel = memo(function LooksPanel() {
  const s = useSettings();
  const [photos, reloadPhotos] = usePhotos();
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const addPhotos = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    const rejected = files.filter((f) => !f.type.startsWith('image/')).map((f) => f.name);
    setError(rejected.length ? `Only images can be used as backgrounds. Skipped: ${rejected.join(', ')}` : null);
    if (!images.length) return;
    const added: Photo[] = images.map((f, i) => ({ id: crypto.randomUUID(), name: f.name, blob: f, addedAt: Date.now() + i }));
    await db.photos.bulkPut(added);
    reloadPhotos();
    // Show the newest one straight away.
    s.set('photoId', added[added.length - 1].id);
    s.set('scene', 'photo');
  };

  const deletePhoto = async (id: string) => {
    await db.photos.delete(id);
    const cur = useSettings.getState();
    if (cur.photoId === id) {
      cur.set('photoId', null);
      if (cur.scene === 'photo') cur.set('scene', 'night');
    }
    reloadPhotos();
  };

  const pickPhoto = (id: string) => {
    s.set('photoId', id);
    s.set('scene', 'photo');
  };

  const styles: { id: Settings['timerStyle']; label: string; art: ReactNode }[] = [
    {
      id: 'ring',
      label: 'Ring',
      art: (
        <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
          <circle cx="20" cy="20" r="16" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="100.5" strokeDashoffset="35" transform="rotate(-90 20 20)" />
          <text x="20" y="23.5" textAnchor="middle" fontSize="9" fill="currentColor">25</text>
        </svg>
      ),
    },
    {
      id: 'numbers',
      label: 'Numbers only',
      art: <span className="grid h-10 place-items-center text-xl font-light tabular-nums">25:00</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-7 text-sm text-muted">
      <Section title="Scene">
        <div role="group" aria-label="Scenes" className="grid grid-cols-2 gap-x-3 gap-y-3.5">
          {SCENES.map(({ id, label, Preview }) => {
            const on = s.scene === id;
            return (
              <button key={id} onClick={() => s.set('scene', id)} aria-pressed={on} className="ring-focus group flex flex-col gap-1.5 rounded-xl text-left">
                <div
                  className={`relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-ink-1 transition-shadow ${
                    on ? 'ring-2 ring-[var(--accent)]' : 'ring-1 ring-white/[0.08] group-hover:ring-white/25'
                  }`}
                >
                  <Preview />
                  {on && <CheckBadge />}
                </div>
                <span className={`truncate px-0.5 text-xs transition-colors ${on ? 'text-text' : 'text-muted group-hover:text-text'}`}>{label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Your photos">
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => {
            const on = s.scene === 'photo' && s.photoId === p.id;
            return (
              <div key={p.id} className="group relative aspect-square">
                <button
                  onClick={() => pickPhoto(p.id)}
                  aria-label={`Use photo ${p.name}`}
                  aria-pressed={on}
                  title={p.name}
                  className={`ring-focus relative size-full overflow-hidden rounded-xl bg-white/[0.04] transition-shadow ${on ? 'ring-2 ring-[var(--accent)]' : 'ring-1 ring-white/[0.08] hover:ring-white/25'}`}
                >
                  {p.url && (
                    // eslint-disable-next-line @next/next/no-img-element -- blob URL thumbnail
                    <img src={p.url} alt="" className="size-full object-cover" />
                  )}
                  {on && <CheckBadge />}
                </button>
                <button
                  onClick={() => void deletePhoto(p.id)}
                  aria-label={`Delete photo ${p.name}`}
                  title="Delete photo"
                  className="ring-focus absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-ink-0/70 text-muted opacity-0 transition hover:text-text group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
            );
          })}
          <button
            onClick={() => fileInput.current?.click()}
            className="ring-focus flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/15 text-faint transition hover:border-white/30 hover:text-text"
          >
            <ImagePlus className="size-5" strokeWidth={1.75} aria-hidden />
            <span className="text-xs">Add photo</span>
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          data-testid="photo-input"
          onChange={(e) => {
            void addPhotos([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        {!photos.length && !error && <p className="text-xs text-faint">Photos stay in this browser. They aren&apos;t included in backups.</p>}
      </Section>

      <Section title="Accent">
        <div className="flex flex-wrap gap-3">
          {ACCENTS.map((a) => {
            const on = s.accent === a.id;
            return (
              <button
                key={a.id}
                onClick={() => s.set('accent', a.id)}
                aria-label={a.label}
                aria-pressed={on}
                title={a.label}
                style={{ backgroundColor: a.hex }}
                className={`ring-focus grid size-8 place-items-center rounded-full text-black/75 transition hover:scale-105 ${on ? 'shadow-[0_0_0_2px_#0e0f22,0_0_0_3.5px_rgba(238,240,255,0.85)]' : 'opacity-80 hover:opacity-100'}`}
              >
                {on && <Check className="size-4" strokeWidth={3} aria-hidden />}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Timer style">
        <div className="grid grid-cols-2 gap-2">
          {styles.map((t) => {
            const on = s.timerStyle === t.id;
            return (
              <button
                key={t.id}
                onClick={() => s.set('timerStyle', t.id)}
                aria-label={t.label}
                aria-pressed={on}
                className={`ring-focus flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 transition ${
                  on ? 'border-[color-mix(in_oklab,var(--accent)_55%,transparent)] bg-white/[0.06] text-text' : 'border-hairline bg-white/[0.025] text-muted hover:bg-white/[0.05] hover:text-text'
                }`}
              >
                {t.art}
                <span className="text-xs">{t.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Ambient">
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-hairline bg-white/[0.025] p-1" role="group" aria-label="Ambient effect">
          {(['off', 'motes', 'stars', 'rain', 'snow', 'petals', 'embers'] as const).map((a) => {
            const on = s.ambient === a;
            return (
              <button
                key={a}
                onClick={() => s.set('ambient', a)}
                aria-pressed={on}
                className={`ring-focus rounded-lg py-1.5 text-xs capitalize transition ${on ? 'bg-white/[0.09] text-text' : 'text-faint hover:text-text'}`}
              >
                {a}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Background dim" aside={<span className="text-xs tabular-nums text-faint">{Math.round(s.dim * 100)}%</span>}>
        <input
          type="range"
          min={0}
          max={0.8}
          step={0.05}
          value={s.dim}
          onChange={(e) => s.set('dim', Number(e.target.value))}
          aria-label="Background dim"
          className="h-1 w-full cursor-pointer accent-[var(--accent)]"
        />
      </Section>
    </div>
  );
});
