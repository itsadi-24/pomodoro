'use client';

import { useEffect } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useToasts } from '@/stores/toasts';
import { Scene } from '@/components/Scene';
import { Ambient } from '@/components/Ambient';
import { TimerScreen } from '@/components/TimerScreen';

export default function Home() {
  // Settings and timer come from localStorage, so render them only on the client.
  const hydrated = useHydrated();
  useEffect(() => {
    // Tasks live in IndexedDB; load them once so the picker and Today tab can list and add.
    useTasks
      .getState()
      .load()
      .catch((e: unknown) => {
        console.error('Loading tasks failed', e);
        useToasts.getState().show({ text: "Couldn't load your tasks — your browser storage may be unavailable." });
      });
    // Ask the browser once to keep our data from being evicted.
    try {
      if (localStorage.getItem('pomodoro-persist-asked')) return;
      localStorage.setItem('pomodoro-persist-asked', '1');
      void navigator.storage?.persist?.();
    } catch {
      // storage unavailable; nothing to protect
    }
  }, []);
  return (
    // Not <main>: TimerScreen renders the banner (top bar) and <main> itself, side by side.
    <div className="relative flex min-h-dvh flex-1 flex-col">
      {hydrated && (
        <>
          <Backdrop />
          <TimerScreen />
        </>
      )}
    </div>
  );
}

/** Scene → ambient particles → dim overlay, fixed behind the whole UI and never catching clicks. */
function Backdrop() {
  const dim = useSettings((s) => s.dim);
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <Scene />
      <Ambient />
      <div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
    </div>
  );
}
