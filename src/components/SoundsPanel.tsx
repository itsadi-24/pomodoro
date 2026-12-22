'use client';

import { memo } from 'react';
import {
  Activity,
  AudioLines,
  AudioWaveform,
  Bell,
  CloudLightning,
  CloudRain,
  Droplets,
  Fan,
  Flame,
  MoonStar,
  Pause,
  Play,
  Tent,
  Trees,
  Volume2,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { SOUND_IDS, useSettings, type SoundId, type SoundsSettings } from '@/stores/settings';
import { SOUND_NAMES } from '@/lib/sounds';
import { anySoundOn, startSounds, useSounds } from '@/hooks/useSoundEngine';
import { Switch } from '@/components/ui/Switch';

const ICONS: Record<SoundId, LucideIcon> = {
  rain: CloudRain,
  tent: Tent,
  thunder: CloudLightning,
  waves: Waves,
  waterfall: Droplets,
  wind: Wind,
  fire: Flame,
  forest: Trees,
  night: MoonStar,
  chimes: Bell,
  fan: Fan,
  pink: Activity,
  brown: AudioWaveform,
  white: AudioLines,
};

const slider = 'h-1 min-w-0 flex-1 cursor-pointer accent-[var(--accent)] transition-opacity';

/** Background sounds, each with a switch and a volume, a master volume and Pause all. */
export const SoundsPanel = memo(function SoundsPanel() {
  const sounds = useSettings((s) => s.sounds);
  const set = useSettings((s) => s.set);
  const paused = useSounds((s) => s.paused);
  const started = useSounds((s) => s.started);
  const anyOn = anySoundOn(sounds);

  // Every control here is a user gesture, so it may start the engine.
  const update = (next: SoundsSettings) => {
    set('sounds', next);
    if (anySoundOn(next)) startSounds();
  };
  const setChannel = (id: SoundId, patch: Partial<SoundsSettings['channels'][SoundId]>) =>
    update({ ...sounds, channels: { ...sounds.channels, [id]: { ...sounds.channels[id], ...patch } } });

  const toggle = (id: SoundId, on: boolean) => {
    // Turning a sound on means "I want to hear it", so it ends a Pause all.
    if (on && paused) useSounds.getState().resumeAll();
    setChannel(id, { on });
  };

  // A mix saved last time waits for a gesture; until then the button offers to play it.
  const waiting = anyOn && !started && !paused;
  const action = paused ? 'Resume' : waiting ? 'Play' : 'Pause all';
  const onAction = () => {
    if (paused || waiting) {
      useSounds.getState().resumeAll();
      startSounds();
    } else {
      useSounds.getState().pauseAll();
    }
  };

  return (
    <section aria-labelledby="sounds-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="sounds-heading" className="font-serif text-2xl font-medium leading-none text-text">
          Background sounds
        </h2>
        <button
          onClick={onAction}
          disabled={!anyOn && !paused}
          className="ring-focus flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white/[0.04] px-3 text-xs text-muted transition hover:bg-white/[0.08] hover:text-text disabled:pointer-events-none disabled:opacity-40"
        >
          {action === 'Pause all' ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
          {action}
        </button>
      </div>

      <ul className="flex flex-col gap-1.5">
        {SOUND_IDS.map((id) => {
          const Icon = ICONS[id];
          const name = SOUND_NAMES[id];
          const { on, vol } = sounds.channels[id];
          return (
            <li
              key={id}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                on ? 'border-white/[0.08] bg-white/[0.06]' : 'border-transparent bg-white/[0.025]'
              }`}
            >
              <Icon className={`size-[18px] shrink-0 transition-colors ${on ? 'text-[var(--accent)]' : 'text-faint'}`} strokeWidth={1.75} aria-hidden />
              <span className={`w-[5.75rem] shrink-0 truncate text-sm transition-colors ${on ? 'text-text' : 'text-muted'}`}>{name}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={vol}
                onChange={(e) => setChannel(id, { vol: Number(e.target.value) })}
                aria-label={`${name} volume`}
                className={`${slider} ${on ? '' : 'opacity-40'}`}
              />
              <Switch label={name} checked={on} onChange={(v) => toggle(id, v)} />
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3 px-3">
        <Volume2 className="size-[18px] shrink-0 text-faint" strokeWidth={1.75} aria-hidden />
        <span className="w-[5.75rem] shrink-0 text-sm text-muted">Master</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={sounds.master}
          onChange={(e) => update({ ...sounds, master: Number(e.target.value) })}
          aria-label="Master volume"
          className={slider}
        />
        {/* Lines the slider up with the channel sliders above (the switch column). */}
        <span className="w-11 shrink-0" aria-hidden />
      </div>

      <p className="text-xs text-faint">Real ambient recordings &amp; in-browser noise</p>
    </section>
  );
});
