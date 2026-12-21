'use client';

import { memo, useState, type ReactNode } from 'react';
import { useSettings, type Settings } from '@/stores/settings';
import { playChime } from '@/lib/chime';
import { notify } from '@/lib/notify';
import { Switch } from '@/components/ui/Switch';

const focusRing = 'ring-focus';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-faint">{title}</h3>
      {children}
    </section>
  );
}

/** Number input that commits on blur/Enter, clamps to range, and restores the old value on junk. */
function NumberField({ label, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(String(value));
  }
  const commit = () => {
    const n = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(n)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(n)));
    setDraft(String(clamped));
    onCommit(clamped);
  };
  return (
    <label className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={draft}
        aria-label={label}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
        className={`w-20 rounded-lg border border-hairline bg-white/[0.04] px-2.5 py-1.5 text-right tabular-nums text-text ${focusRing}`}
      />
    </label>
  );
}

function Toggle({ label, checked, onChange, disabled, note }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <Switch label={label} checked={checked} onChange={onChange} disabled={disabled} />
      </div>
      {note && <p className="text-xs text-faint">{note}</p>}
    </div>
  );
}

const CHIMES: { id: Settings['chime']; label: string }[] = [
  { id: 'bell', label: 'Bell' },
  { id: 'soft', label: 'Soft' },
  { id: 'digital', label: 'Digital' },
  { id: 'off', label: 'Off' },
];

/** Timer (durations, focus mode), auto-start, daily goal, chime, notifications, sound-on-break. */
export const SettingsPanel = memo(function SettingsPanel() {
  const s = useSettings();
  const [notifNote, setNotifNote] = useState<string | null>(null);
  const supported = typeof Notification !== 'undefined';

  const setDuration = (k: keyof Settings['durations'], n: number) => s.set('durations', { ...s.durations, [k]: n });

  const toggleNotifications = async (on: boolean) => {
    if (!on) {
      s.set('notifications', false);
      setNotifNote(null);
      return;
    }
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      s.set('notifications', true);
      setNotifNote(null);
    } else {
      s.set('notifications', false);
      setNotifNote('Blocked in browser settings');
    }
  };

  return (
    <div className="flex flex-col gap-6 text-sm text-muted">
      <Section title="Timer">
        <NumberField label="Focus (min)" value={s.durations.focus} min={1} max={180} onCommit={(n) => setDuration('focus', n)} />
        <NumberField label="Short break (min)" value={s.durations.short} min={1} max={180} onCommit={(n) => setDuration('short', n)} />
        <NumberField label="Long break (min)" value={s.durations.long} min={1} max={180} onCommit={(n) => setDuration('long', n)} />
        <NumberField label="Long break every (sessions)" value={s.longEvery} min={2} max={10} onCommit={(n) => s.set('longEvery', n)} />
        <Toggle
          label="Focus mode"
          checked={s.focusMode}
          onChange={(v) => s.set('focusMode', v)}
          note="While the timer runs, fade the controls after 4 s without input. Move or press a key to bring them back."
        />
      </Section>

      <Section title="Flow">
        <Toggle label="Auto-start breaks" checked={s.autoStartBreaks} onChange={(v) => s.set('autoStartBreaks', v)} />
        <Toggle label="Auto-start focus" checked={s.autoStartFocus} onChange={(v) => s.set('autoStartFocus', v)} />
        <Toggle
          label="Pause sound on breaks"
          checked={s.pauseMusicOnBreak}
          onChange={(v) => s.set('pauseMusicOnBreak', v)}
          note="Music and background sounds pause when a break starts and come back with focus."
        />
      </Section>

      <Section title="Goal">
        <NumberField label="Daily focus goal (min)" value={s.dailyGoalMin} min={10} max={720} onCommit={(n) => s.set('dailyGoalMin', n)} />
      </Section>

      <Section title="Sound">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/[0.04] p-1" role="group" aria-label="Chime">
          {CHIMES.map((c) => (
            <button
              key={c.id}
              onClick={() => s.set('chime', c.id)}
              aria-pressed={s.chime === c.id}
              className={`rounded-lg py-1.5 text-xs transition ${focusRing} ${s.chime === c.id ? 'bg-white/[0.09] text-text' : 'text-muted hover:text-text'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={s.chimeVolume}
            onChange={(e) => s.set('chimeVolume', Number(e.target.value))}
            aria-label="Chime volume"
            className="h-1 flex-1 accent-[var(--accent)]"
          />
          <button
            onClick={() => playChime(s.chime, s.chimeVolume)}
            className={`rounded-lg border border-hairline bg-white/[0.04] px-3 py-1.5 text-xs text-muted transition hover:bg-white/[0.08] hover:text-text ${focusRing}`}
          >
            Test
          </button>
        </div>
      </Section>

      <Section title="Notifications">
        <Toggle
          label="Desktop notifications"
          checked={s.notifications}
          disabled={!supported}
          onChange={(v) => void toggleNotifications(v)}
          note={!supported ? 'Not supported in this browser' : (notifNote ?? undefined)}
        />
        {s.notifications && (
          <button
            onClick={() => notify('Pomodoro', 'Notifications are working.')}
            className={`self-start rounded-lg border border-hairline bg-white/[0.04] px-3 py-1.5 text-xs text-muted transition hover:bg-white/[0.08] hover:text-text ${focusRing}`}
          >
            Send test notification
          </button>
        )}
      </Section>
    </div>
  );
});
