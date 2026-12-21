import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useUi } from '@/stores/ui';
import { useShortcuts } from './useShortcuts';

const handlers = () => ({
  toggle: vi.fn(),
  skip: vi.fn(),
  reset: vi.fn(),
  fullscreen: vi.fn(),
  music: vi.fn(),
  drawer: vi.fn(),
  today: vi.fn(),
  sheet: vi.fn(),
});

const space = (target: EventTarget) => {
  const ev = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return ev;
};

const mount = (html: string) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.appendChild(host);
  return host.firstElementChild as HTMLElement;
};

const key = (target: EventTarget, k: string) => {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return ev;
};

/** A mouse/touch press that focuses the element, as a click does. */
const pointerFocus = (el: HTMLElement) => {
  el.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  el.focus();
};

afterEach(() => {
  document.body.innerHTML = '';
  useUi.setState({ sheet: null });
});

describe('useShortcuts: Space', () => {
  it('toggles the timer from the page body', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const ev = space(document.body);
    expect(h.toggle).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
  });

  it.each([
    ['a button', '<button>Go</button>'],
    ['a link', '<a href="#x">x</a>'],
    ['a tab', '<div role="tab" tabindex="0">Stats</div>'],
    ['a switch', '<span role="switch" tabindex="0"></span>'],
    ['a menu item', '<div role="menuitemradio" tabindex="0">Task</div>'],
  ])('leaves %s to its own default', (_name, html) => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const ev = space(mount(html));
    expect(h.toggle).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
  });

  it('other keys still work on a focused button', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    mount('<button>Go</button>').dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }));
    expect(h.skip).toHaveBeenCalledTimes(1);
  });
});

describe('useShortcuts: focus left behind by the mouse', () => {
  it('Space after a mouse click on a drawer switch toggles the timer, not the switch', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const sw = mount('<button role="switch" aria-checked="false">Rain</button>');
    pointerFocus(sw);
    const ev = space(sw);
    expect(h.toggle).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
  });

  it('a keyboard-focused button still owns Space', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const btn = mount('<button>Go</button>');
    key(document.body, 'Tab');
    btn.focus();
    const ev = space(btn);
    expect(h.toggle).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
  });

  it('focus moved by the keyboard after a click (arrowing through tabs) owns Space again', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const host = mount('<div><button role="tab">A</button><button role="tab">B</button></div>');
    const [a, b] = [...host.querySelectorAll('button')];
    pointerFocus(a);
    key(a, 'ArrowRight');
    b.focus();
    space(b);
    expect(h.toggle).not.toHaveBeenCalled();
  });

  it('a focused range input does not block shortcuts', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const range = mount('<input type="range" min="0" max="1" step="0.1" />');
    pointerFocus(range);
    key(range, 's');
    space(range);
    expect(h.skip).toHaveBeenCalledTimes(1);
    expect(h.toggle).toHaveBeenCalledTimes(1);
  });

  it('text inputs still block shortcuts', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    const input = mount('<input type="text" />');
    input.focus();
    key(input, 's');
    space(input);
    expect(h.skip).not.toHaveBeenCalled();
    expect(h.toggle).not.toHaveBeenCalled();
  });
});

describe('useShortcuts: shortcut sheet open', () => {
  it('ignores shortcuts behind the sheet except ?', () => {
    const h = handlers();
    renderHook(() => useShortcuts(h));
    useUi.setState({ sheet: 'shortcuts' });
    for (const k of [' ', 's', 'r', 'f', 'm', 'd', 't']) key(document.body, k);
    expect(h.toggle).not.toHaveBeenCalled();
    expect(h.skip).not.toHaveBeenCalled();
    expect(h.reset).not.toHaveBeenCalled();
    expect(h.fullscreen).not.toHaveBeenCalled();
    expect(h.music).not.toHaveBeenCalled();
    expect(h.drawer).not.toHaveBeenCalled();
    expect(h.today).not.toHaveBeenCalled();
    key(document.body, '?');
    expect(h.sheet).toHaveBeenCalledTimes(1);
  });
});
