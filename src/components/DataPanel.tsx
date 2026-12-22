'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { db } from '@/lib/db';
import { buildBackup, parseBackup, previewBackup, applyBackup, type Backup } from '@/lib/backup';
import { dayKey } from '@/lib/days';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { usePlayer } from '@/stores/player';
import { useAuth } from '@/hooks/useCloudSync';
import { clearSyncBase } from '@/lib/sync';
import { useTasks } from '@/stores/tasks';
import { confirmDialog } from '@/stores/confirm';

const focusRing = 'ring-focus';
// Colours stay out of the base, so the Reset button's rose border and text don't fight them.
const btnBase = `inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition ${focusRing}`;
const btn = `${btnBase} border-hairline bg-white/[0.04] text-muted hover:bg-white/[0.08] hover:text-text`;

const STORAGE_ERROR = 'Something went wrong saving — your browser storage may be full.';

/** Export, import (merge/replace) and reset. */
export const DataPanel = memo(function DataPanel() {
  const signedIn = useAuth((s) => s.user !== null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void navigator.storage?.persisted?.().then((p) => !cancelled && setPersisted(p));
    return () => {
      cancelled = true;
    };
  }, []);

  const exportData = async () => {
    const backup = await buildBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pomodoro-backup-${dayKey(Date.now())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Exported ${backup.sessions.length} sessions`);
  };

  const chooseFile = async (file: File | undefined) => {
    setStatus(null);
    setPending(null);
    setError(null);
    if (!file) return;
    try {
      setPending(parseBackup(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Not a Pomodoro backup file');
    }
  };

  const apply = async (mode: 'merge' | 'replace') => {
    if (!pending) return;
    if (
      mode === 'replace' &&
      !(await confirmDialog({
        title: 'Replace all data with backup?',
        message: `Your current sessions, tasks, and YouTube links will be replaced${signedIn ? ', in your account and on your other devices too' : ''}.`,
        confirmLabel: 'Replace',
        destructive: true,
      }))
    ) {
      return;
    }
    try {
      await applyBackup(pending, mode);
      await useTasks.getState().load();
      await usePlayer.getState().load();
      useTimer.getState().recountToday(await db.sessions.toArray());
      setError(null);
      setStatus(`${mode === 'merge' ? 'Merged' : 'Replaced with'} ${pending.sessions.length} sessions`);
      await followUpSync();
    } catch {
      setStatus(null);
      setError(STORAGE_ERROR);
    }
    setPending(null);
  };

  /**
   * After a bulk change. Signed in, the account follows it. Signed out, forget the last sync, so
   * that signing in later brings the account's data back instead of deleting it.
   */
  const followUpSync = async () => {
    if (useAuth.getState().user) void useAuth.getState().syncNow();
    else await clearSyncBase();
  };

  const resetAll = async () => {
    const first = await confirmDialog({
      title: 'Delete all data?',
      message: `This removes all your sessions, tasks, music, and photos, and resets settings.${
        signedIn ? ' It also deletes them from your account and your other devices. To clear only this browser, sign out first.' : ''
      }`,
      confirmLabel: 'Continue',
      destructive: true,
    });
    if (!first) return;
    const second = await confirmDialog({
      title: 'Really delete everything?',
      message: 'This action cannot be undone.',
      confirmLabel: 'Delete everything',
      destructive: true,
    });
    if (!second) return;
    try {
      usePlayer.getState().pause();
      await Promise.all([db.sessions.clear(), db.tracks.clear(), db.photos.clear(), db.tasks.clear()]);
      useSettings.getState().replaceAll(DEFAULT_SETTINGS);
      useTimer.getState().hardReset();
      useTimer.getState().recountToday(await db.sessions.toArray());
      await useTasks.getState().load();
      await usePlayer.getState().load();
      setError(null);
      setStatus('Everything was reset');
      await followUpSync();
    } catch {
      setStatus(null);
      setError(STORAGE_ERROR);
    }
    setPending(null);
  };

  const preview = pending ? previewBackup(pending) : null;

  return (
    <div className="flex flex-col gap-6 text-sm text-muted">
      <section className="flex flex-col gap-2.5">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-faint">Export</h3>
        <button onClick={() => void exportData()} className={`${btn} self-start`}>
          <Download className="size-4" /> Export backup
        </button>
        <p className="text-xs text-faint">Songs and photos you uploaded aren&apos;t included.</p>
      </section>

      <section className="flex flex-col gap-2.5">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-faint">Import</h3>
        <button onClick={() => fileInput.current?.click()} className={`${btn} self-start`}>
          <Upload className="size-4" /> Choose backup file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          data-testid="import-input"
          onChange={(e) => {
            void chooseFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {error && (
          <p role="alert" className="text-xs text-rose-300">
            {error}
          </p>
        )}
        {preview && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-hairline bg-white/[0.025] p-3">
            <p>{preview.sessions === 0 ? '0 sessions' : `${preview.sessions} sessions, ${preview.from} → ${preview.to}`}</p>
            <div className="flex gap-2">
              <button onClick={() => void apply('merge')} className={btn}>
                Merge
              </button>
              <button onClick={() => void apply('replace')} className={btn}>
                Replace
              </button>
            </div>
          </div>
        )}
        {status && (
          <p role="status" className="text-xs text-muted">
            {status}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-faint">Reset</h3>
        <button onClick={() => void resetAll()} className={`${btnBase} self-start border-rose-400/30 text-rose-200 hover:bg-rose-400/10`}>
          Reset all data
        </button>
      </section>

      {persisted !== null && (
        <p className="text-xs text-faint">Storage: {persisted ? 'protected' : 'may be cleared by the browser'}</p>
      )}
    </div>
  );
});
