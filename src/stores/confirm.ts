import { create } from 'zustand';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ConfirmStore {
  current: ConfirmRequest | null;
  open: (opts: ConfirmOptions) => Promise<boolean>;
  answer: (confirmed: boolean) => void;
}

export const useConfirm = create<ConfirmStore>()((set, get) => ({
  current: null,
  open: (opts) =>
    new Promise<boolean>((resolve) => {
      // Cancel any previous pending prompt cleanly before opening a new one.
      get().current?.resolve(false);
      set({ current: { ...opts, resolve } });
    }),
  answer: (confirmed) => {
    const req = get().current;
    if (!req) return;
    set({ current: null });
    req.resolve(confirmed);
  },
}));

/** Opens the in-app Night-glass confirmation dialog (replaces `window.confirm`). */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return useConfirm.getState().open(opts);
}
