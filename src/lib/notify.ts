/** Shows a desktop notification; no-op unless permission was already granted. */
export function notify(title: string, body: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body });
  } catch {
    // Some browsers (e.g. Android Chrome) only allow notifications from a service worker.
  }
}
