'use client';

import { AudioLines, ChartNoAxesColumn, ListTodo, Palette, Settings2, type LucideIcon } from 'lucide-react';
import { useSettings, type DrawerTab } from '@/stores/settings';
import { DRAWER_ID, closeDrawer, navButtonId, openDrawer } from '@/components/Drawer';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

const ITEMS: { id: DrawerTab; label: string; Icon: LucideIcon }[] = [
  { id: 'tasks', label: 'Tasks', Icon: ListTodo },
  { id: 'sounds', label: 'Sounds', Icon: AudioLines },
  { id: 'stats', label: 'Stats', Icon: ChartNoAxesColumn },
  { id: 'looks', label: 'Looks', Icon: Palette },
  { id: 'settings', label: 'Settings', Icon: Settings2 },
];

interface Props {
  /** What's playing, if anything ("Lofi · Rain + Waves"); lights up Sounds. */
  nowPlaying?: string | null;
  faded: boolean;
}

/**
 * The one way into every panel: a labelled row at the bottom, a tab bar on phones. Pressing the open
 * panel's button closes it. It stays above the scrim, so panels can be switched while one is open.
 */
export function NavBar({ nowPlaying, faded }: Props) {
  const open = useSettings((s) => s.drawerOpen);
  const tab = useSettings((s) => s.drawerTab);
  return (
    <div
      data-faded={faded}
      className="chrome fixed inset-x-0 bottom-0 z-40 flex shrink-0 justify-center sm:relative sm:px-4 sm:pb-4"
    >
      <nav
        aria-label="Panels"
        className="glass flex w-full justify-around rounded-none border-x-0 border-b-0 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 max-sm:bg-[rgba(12,13,30,0.92)] sm:w-auto sm:gap-0.5 sm:rounded-full sm:border sm:p-1"
      >
        {ITEMS.map(({ id, label, Icon }) => {
          const active = open && tab === id;
          const playing = id === 'sounds' && Boolean(nowPlaying);
          return (
            <button
              key={id}
              id={navButtonId(id)}
              type="button"
              aria-expanded={active}
              aria-controls={DRAWER_ID}
              aria-label={playing ? `${label}, playing ${nowPlaying}` : label}
              title={playing ? `Playing ${nowPlaying}` : undefined}
              onClick={blurAfterPointer(() => (active ? closeDrawer() : openDrawer(id)))}
              className={`ring-focus flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[11px] transition-colors sm:flex-none sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:py-2.5 sm:text-[13px] ${
                active ? 'text-text sm:bg-white/[0.1]' : 'text-muted hover:text-text sm:hover:bg-white/[0.05]'
              }`}
            >
              <Icon className={`size-5 sm:size-[17px] ${active || playing ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.75} aria-hidden />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
