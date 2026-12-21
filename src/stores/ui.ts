import { create } from 'zustand';

export type SheetId = 'shortcuts';

interface UiStore {
  /** The modal sheet on top of everything, if any. */
  sheet: SheetId | null;
  /** How many popovers (menus, pickers) are open; focus mode stays off while > 0. */
  menuOpen: number;
  openSheet: (s: SheetId) => void;
  closeSheet: () => void;
  menuOpened: () => void;
  menuClosed: () => void;
}

/** Transient UI state. The drawer's open state and tab live in settings, so they persist. */
export const useUi = create<UiStore>()((set) => ({
  sheet: null,
  menuOpen: 0,
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  menuOpened: () => set((s) => ({ menuOpen: s.menuOpen + 1 })),
  menuClosed: () => set((s) => ({ menuOpen: Math.max(0, s.menuOpen - 1) })),
}));
