'use client';

import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db } from '@/lib/db';
import type { SessionRecord } from '@/lib/types';

/** All recorded sessions, kept live. Empty while loading. */
export function useSessions(): SessionRecord[] {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  useEffect(() => {
    const sub = liveQuery(() => db.sessions.toArray()).subscribe({
      next: setSessions,
      error: () => {},
    });
    return () => sub.unsubscribe();
  }, []);
  return sessions;
}
