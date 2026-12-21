import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPip, pipSupported } from './pip';

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).documentPictureInPicture;
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('style');
  document.documentElement.className = '';
  document.body.className = '';
});

function stubPip(win: Window | Error) {
  const requestWindow = vi.fn(() => (win instanceof Error ? Promise.reject(win) : Promise.resolve(win)));
  (window as unknown as Record<string, unknown>).documentPictureInPicture = { requestWindow };
  return requestWindow;
}

describe('pip', () => {
  it('is unsupported without the API', async () => {
    expect(pipSupported()).toBe(false);
    expect(await openPip()).toBeNull();
  });

  it('is supported with the API', () => {
    stubPip(document.implementation.createHTMLDocument('').defaultView ?? window);
    expect(pipSupported()).toBe(true);
  });

  it('copies styles, html style/classes and body classes into the PiP document', async () => {
    document.head.innerHTML =
      '<style id="a">body{color:red}</style><link rel="stylesheet" href="/x.css"><link rel="icon" href="/i.ico"><meta name="m">';
    document.documentElement.className = 'font-a h-full';
    document.documentElement.setAttribute('style', '--accent: #a78bfa;');
    document.body.className = 'bg-ink-0';
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const win = frame.contentWindow!;
    const request = stubPip(win);

    const got = await openPip(300, 200);
    expect(got).toBe(win);
    expect(request).toHaveBeenCalledWith({ width: 300, height: 200 });
    const d = win.document;
    expect(d.head.querySelector('style#a')?.textContent).toBe('body{color:red}');
    expect(d.head.querySelector('link[rel="stylesheet"]')?.getAttribute('href')).toBe('/x.css');
    expect(d.head.querySelector('link[rel="icon"]')).toBeNull();
    expect(d.documentElement.className).toBe('font-a h-full');
    expect(d.documentElement.getAttribute('style')).toContain('--accent');
    expect(d.body.className).toBe('bg-ink-0');
  });

  it('returns null when the request is denied', async () => {
    stubPip(new Error('NotAllowedError'));
    expect(await openPip()).toBeNull();
  });
});
