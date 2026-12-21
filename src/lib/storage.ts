import type { StateStorage } from 'zustand/middleware';

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

// Newer Node versions define a `localStorage` global on the server that is
// unusable without --localstorage-file. Only hand zustand a storage that works,
// so prerendering falls back to in-memory state instead of crashing.
export function safeLocalStorage(): StateStorage {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      return localStorage;
    }
  } catch {
    // access itself can throw (blocked storage)
  }
  return noopStorage;
}
