/** Pull a video and/or playlist id out of a YouTube link; null when it is not one. */
export function parseYouTubeUrl(input: string): { videoId?: string; playlistId?: string } | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let videoId: string | undefined;
  const playlistId = url.searchParams.get('list') || undefined;
  if (host === 'youtu.be') {
    videoId = url.pathname.split('/')[1] || undefined;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') videoId = url.searchParams.get('v') || undefined;
    else if (['embed', 'shorts', 'live', 'v'].includes(parts[0]) && parts[1]) videoId = parts[1];
  } else {
    return null;
  }
  if (videoId && !/^[\w-]{6,}$/.test(videoId)) videoId = undefined;
  if (!videoId && !playlistId) return null;
  return { ...(videoId && { videoId }), ...(playlistId && { playlistId }) };
}
