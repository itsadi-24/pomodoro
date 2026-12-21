import { useSyncExternalStore } from 'react';
import { pipSupported } from '@/lib/pip';

const subscribe = () => () => {};

/** Whether Document Picture-in-Picture exists; false during server render and hydration. */
export function usePipSupported(): boolean {
  return useSyncExternalStore(subscribe, pipSupported, () => false);
}
