/** Document Picture-in-Picture (Chrome/Edge 116+): a small always-on-top window we can render into. */

interface DocumentPip {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

function api(): DocumentPip | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { documentPictureInPicture?: DocumentPip }).documentPictureInPicture ?? null;
}

export function pipSupported(): boolean {
  return typeof window !== 'undefined' && 'documentPictureInPicture' in window && api() !== null;
}

/**
 * Opens the PiP window and gives it the page's look: every `<style>` and stylesheet `<link>` (cloned),
 * plus the classes and inline style of `<html>` (font variables, `--accent`) and the classes of `<body>`.
 * Returns null when unsupported or denied (it needs a user gesture).
 */
export async function openPip(width = 260, height = 150): Promise<Window | null> {
  const pip = api();
  if (!pip) return null;
  let win: Window;
  try {
    win = await pip.requestWindow({ width, height });
  } catch {
    return null;
  }
  const doc = win.document;
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    doc.head.appendChild(node.cloneNode(true));
  });
  doc.documentElement.className = document.documentElement.className;
  const style = document.documentElement.getAttribute('style');
  if (style) doc.documentElement.setAttribute('style', style);
  doc.body.className = document.body.className;
  return win;
}
