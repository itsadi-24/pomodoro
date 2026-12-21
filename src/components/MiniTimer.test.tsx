import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MiniTimer, useMiniTimer } from './MiniTimer';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { ACCENT_HEX } from '@/lib/accents';

function Host({ onToggle }: { onToggle: () => void }) {
  const mini = useMiniTimer(onToggle);
  return (
    <div>
      {mini.button}
      {mini.portal}
    </div>
  );
}

const frameWindow = () => {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  return { frame, win: frame.contentWindow! };
};

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).documentPictureInPicture;
  vi.restoreAllMocks();
  useTimer.getState().hardReset();
});

describe('MiniTimer', () => {
  it('renders mode, time and a working Start button into the given window', async () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const win = frame.contentWindow!;
    const onToggle = vi.fn();
    render(<div />);
    const { unmount } = render(<MiniTimer win={win} onToggle={onToggle} />);
    expect(win.document.body.textContent).toContain('Focus');
    const btn = win.document.body.querySelector('button')!;
    expect(btn.textContent).toContain('Start');
    await act(async () => btn.click());
    expect(onToggle).toHaveBeenCalled();
    unmount();
    frame.remove();
  });

  it('shows no button where unsupported', () => {
    render(<Host onToggle={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Mini timer' })).toBeNull();
  });

  it('opens on click and unmounts the portal when the PiP window closes', async () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const win = frame.contentWindow!;
    (window as unknown as Record<string, unknown>).documentPictureInPicture = {
      requestWindow: () => Promise.resolve(win),
    };
    useTimer.setState({ mode: 'focus', status: 'idle' });
    render(<Host onToggle={() => {}} />);
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Mini timer' }));
    });
    expect(win.document.body.textContent).toContain('Start');
    await act(async () => {
      win.dispatchEvent(new Event('pagehide'));
    });
    expect(win.document.body.textContent).not.toContain('Start');
    frame.remove();
  });
});

describe('MiniTimer: its own clock and look', () => {
  it('ticks from the PiP window\'s own interval, not the page\'s', () => {
    const { frame, win } = frameWindow();
    let tick: (() => void) | undefined;
    vi.spyOn(win, 'setInterval').mockImplementation(((fn: () => void) => {
      tick = fn;
      return 1;
    }) as typeof win.setInterval);
    const T = 1_700_000_000_000;
    const now = vi.spyOn(Date, 'now').mockReturnValue(T);
    useTimer.setState({ mode: 'focus', status: 'running', plannedSec: 60, endsAt: T + 60_000 });
    const { unmount } = render(<MiniTimer win={win} onToggle={() => {}} />);
    expect(win.document.body.textContent).toContain('01:00');
    now.mockReturnValue(T + 5_000);
    act(() => tick?.());
    expect(win.document.body.textContent).toContain('00:55');
    unmount();
    frame.remove();
  });

  it('follows accent changes', () => {
    const { frame, win } = frameWindow();
    useSettings.getState().set('accent', 'teal');
    const { unmount } = render(<MiniTimer win={win} onToggle={() => {}} />);
    expect(win.document.documentElement.style.getPropertyValue('--accent')).toBe(ACCENT_HEX.teal);
    act(() => useSettings.getState().set('accent', 'coral'));
    expect(win.document.documentElement.style.getPropertyValue('--accent')).toBe(ACCENT_HEX.coral);
    unmount();
    useSettings.getState().set('accent', 'violet');
    frame.remove();
  });

  it('closes a window that arrives after the page unmounted', async () => {
    const { frame, win } = frameWindow();
    const close = vi.spyOn(win, 'close').mockImplementation(() => {});
    let resolve: (w: Window) => void = () => {};
    (window as unknown as Record<string, unknown>).documentPictureInPicture = {
      requestWindow: () => new Promise<Window>((r) => (resolve = r)),
    };
    const { unmount } = render(<Host onToggle={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mini timer' }));
    unmount();
    await act(async () => resolve(win));
    expect(close).toHaveBeenCalled();
    frame.remove();
  });
});
