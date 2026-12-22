'use client';

import { memo, useState, type FormEvent } from 'react';
import { Cloud, LogOut, RefreshCw } from 'lucide-react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/hooks/useCloudSync';

const inputClass =
  'ring-focus w-full rounded-lg border border-hairline bg-white/[0.04] px-3 py-2 text-sm text-text placeholder:text-faint';
const btnClass =
  'ring-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-text transition hover:bg-white/[0.09] disabled:pointer-events-none disabled:opacity-45';

/** Email/password Supabase auth and manual sync trigger for lightweight cloud data. */
export const AccountPanel = memo(function AccountPanel() {
  const { user, ready, syncing, lastSyncedAt, error: syncError, syncNow, signOut } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isSupabaseConfigured()) {
    return <p className="text-xs text-faint">Cloud sync is not configured in this environment.</p>;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const client = getSupabase();
    if (!client) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === 'signin') {
        const { error: err } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (err) setError(err.message);
        else setPassword('');
      } else {
        const { data, error: err } = await client.auth.signUp({ email: email.trim(), password });
        if (err) {
          setError(err.message);
        } else if (!data.session) {
          setMessage('Account created. Check your email to confirm, then sign in.');
        } else {
          setPassword('');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return <p className="text-xs text-faint">Checking account…</p>;
  }

  if (user) {
    const syncedText = lastSyncedAt
      ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : 'Ready to sync';
    return (
      <div className="flex flex-col gap-3 text-sm text-muted">
        <div className="flex items-center gap-2 text-text">
          <Cloud className="size-4 shrink-0 text-[var(--accent)]" strokeWidth={1.75} aria-hidden />
          <span className="truncate">{user.email}</span>
        </div>
        <p className="text-xs text-faint">
          Syncs sessions, tasks, YouTube links &amp; settings. Uploaded photos and audio stay in this browser.
        </p>
        <p className="text-xs tabular-nums text-faint">{syncing ? 'Syncing…' : syncedText}</p>
        {syncError && (
          <p role="alert" className="text-xs text-rose-300">
            {syncError}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button onClick={() => void syncNow()} disabled={syncing} className={btnClass}>
            <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden />
            Sync now
          </button>
          <button onClick={() => void signOut()} className={btnClass}>
            <LogOut className="size-3.5" aria-hidden />
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3 text-sm text-muted">
      <p className="text-xs text-faint">
        Sign in to sync sessions, tasks, YouTube links, and settings across devices.
      </p>
      <input
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email address"
        aria-label="Email address"
        className={inputClass}
      />
      <input
        type="password"
        required
        minLength={6}
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password (min 6 chars)"
        aria-label="Password"
        className={inputClass}
      />
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-xs text-emerald-300">
          {message}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <button type="submit" disabled={busy} className={btnClass}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
            setError(null);
            setMessage(null);
          }}
          className="ring-focus rounded px-1.5 py-1 text-xs text-faint transition hover:text-text"
        >
          {mode === 'signin' ? 'Need an account?' : 'Have an account?'}
        </button>
      </div>
    </form>
  );
});
