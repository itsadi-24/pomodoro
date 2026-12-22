import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { stubViewport } from '@/test/matchMedia';
import { openDrawer } from './Drawer';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { useUi } from '@/stores/ui';
import { summarize } from '@/lib/stats';
import { TimerScreen } from './TimerScreen';

// Pass-through spy: only the Stats panel calls summarize, so its call count shows when it renders.
vi.mock('@/lib/stats', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/stats')>();
  return { ...mod, summarize: vi.fn(mod.summarize) };
});

const faded = () => screen.getByRole('banner').getAttribute('data-faded');
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('focus mode on the timer screen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useSettings.setState({ focusMode: true, drawerOpen: false, drawerTab: 'looks' });
    useUi.setState({ sheet: null, menuOpen: 0 });
    useTimer.getState().hardReset();
    useTimer.getState().start();
  });
  afterEach(() => {
    useTimer.getState().hardReset();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('fades the top bar after 4 s of no input while running', () => {
    render(<TimerScreen />);
    expect(faded()).toBe('false');
    wait(5000);
    expect(faded()).toBe('true');
  });

  it('focusModeStaysWhileOverlayOpen: a menu keeps the chrome visible', () => {
    useUi.setState({ menuOpen: 1 });
    render(<TimerScreen />);
    wait(5000);
    expect(faded()).toBe('false');
  });

  it('focusModeStaysWhileOverlayOpen: an open overlay drawer keeps the chrome visible', () => {
    stubViewport(false);
    render(<TimerScreen />);
    act(() => openDrawer());
    wait(5000);
    expect(faded()).toBe('false');
  });

  it('focusModeStaysWhileOverlayOpen: the shortcut sheet keeps the chrome visible', () => {
    useUi.setState({ sheet: 'shortcuts' });
    render(<TimerScreen />);
    wait(5000);
    expect(faded()).toBe('false');
  });

  it('stays visible when the setting is off or the timer is paused', () => {
    useSettings.setState({ focusMode: false });
    const { unmount } = render(<TimerScreen />);
    wait(5000);
    expect(faded()).toBe('false');
    unmount();
    useSettings.setState({ focusMode: true });
    useTimer.getState().pause();
    render(<TimerScreen />);
    wait(5000);
    expect(faded()).toBe('false');
  });

  it('a docked drawer does not suppress focus mode, and the drawer itself never fades', () => {
    stubViewport(true);
    useSettings.setState({ drawerOpen: true });
    render(<TimerScreen />);
    wait(5000);
    expect(faded()).toBe('true');
    const drawer = screen.getByRole('complementary', { name: 'Panel' });
    expect(drawer.getAttribute('data-open')).toBe('true');
    expect(drawer.closest('[data-faded="true"]')).toBeNull();
  });
});

describe('timer screen layout', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('does not reopen a persisted overlay drawer at startup', () => {
    stubViewport(false);
    useSettings.setState({ drawerOpen: true });
    render(<TimerScreen />);
    expect(useSettings.getState().drawerOpen).toBe(false);
  });

  it('keeps a persisted docked drawer open at startup', () => {
    stubViewport(true);
    useSettings.setState({ drawerOpen: true });
    render(<TimerScreen />);
    expect(useSettings.getState().drawerOpen).toBe(true);
  });

  it('has a banner outside main, and the nav buttons control the drawer', () => {
    useSettings.setState({ drawerOpen: false });
    render(<TimerScreen />);
    const banner = screen.getByRole('banner');
    expect(screen.getByRole('main').contains(banner)).toBe(false);
    const toggle = screen.getByRole('button', { name: 'Tasks' });
    const id = toggle.getAttribute('aria-controls');
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)?.tagName).toBe('ASIDE');
  });

  it('a mouse click on Skip blurs it, so a later Space toggles the timer instead of skipping again', () => {
    useSettings.setState({ drawerOpen: false });
    useTimer.getState().hardReset();
    render(<TimerScreen />);
    const skip = screen.getByRole('button', { name: 'Skip' });
    skip.focus();
    fireEvent.click(skip, { detail: 1 });
    expect(useTimer.getState()).toMatchObject({ mode: 'short', status: 'idle' });
    expect(document.activeElement).not.toBe(skip);
    act(() => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })));
    expect(useTimer.getState()).toMatchObject({ mode: 'short', status: 'running' });
    useTimer.getState().hardReset();
  });

  it('keyboard activation (detail 0) keeps focus on the button', () => {
    useSettings.setState({ drawerOpen: false });
    useTimer.getState().hardReset();
    render(<TimerScreen />);
    const tab = screen.getByRole('tab', { name: /^Long/ });
    tab.focus();
    fireEvent.click(tab, { detail: 0 });
    expect(useTimer.getState().mode).toBe('long');
    expect(document.activeElement).toBe(tab);
    useTimer.getState().hardReset();
  });

  it('has no Stop, and the Tasks button toggles the Tasks panel', () => {
    useSettings.setState({ drawerOpen: false, drawerTab: 'looks' });
    render(<TimerScreen />);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    const tasksBtn = screen.getByRole('button', { name: 'Tasks' });
    fireEvent.click(tasksBtn);
    expect(useSettings.getState()).toMatchObject({ drawerOpen: true, drawerTab: 'tasks' });
    fireEvent.click(tasksBtn);
    expect(useSettings.getState().drawerOpen).toBe(false);
  });
});

describe('ring label and quote', () => {
  beforeEach(() => {
    useSettings.setState({ drawerOpen: false, longEvery: 4 });
    useTimer.getState().hardReset();
  });
  afterEach(() => useTimer.getState().hardReset());

  it('names the session or break, and always shows the quote', () => {
    render(<TimerScreen />);
    expect(screen.getByText('Session 1 of 4')).toBeTruthy();
    expect(screen.getByRole('figure')).toBeTruthy();
    expect(screen.getByText('Working on')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /^Short/ }));
    expect(screen.getByText('Short break')).toBeTruthy();
    expect(screen.getByRole('figure')).toBeTruthy();
  });
});

describe('drawer panels while the timer runs', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    stubViewport(true);
    useSettings.setState({ drawerOpen: true, drawerTab: 'stats' });
    useUi.setState({ sheet: null, menuOpen: 0 });
    useTimer.getState().hardReset();
    useTimer.getState().start();
  });
  afterEach(() => {
    useTimer.getState().hardReset();
    useSettings.setState({ drawerOpen: false, drawerTab: 'looks' });
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('the open Stats panel does not re-render on timer ticks', () => {
    render(<TimerScreen />);
    expect(screen.getByRole('tab', { name: 'Year' })).toBeTruthy();
    const clock = screen.getByRole('timer').textContent;
    const before = vi.mocked(summarize).mock.calls.length;
    expect(before).toBeGreaterThan(0);
    wait(2000);
    // The timer screen did re-render (the clock moved on)…
    expect(screen.getByRole('timer').textContent).not.toBe(clock);
    // …but the Stats panel didn't.
    expect(vi.mocked(summarize).mock.calls.length).toBe(before);
  });
});
