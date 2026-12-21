'use client';

import { useEffect, useState } from 'react';

/** The slice of the YouTube IFrame API we use. */
export interface YTPlayer {
  loadVideoById(id: string): void;
  cueVideoById(id: string): void;
  loadPlaylist(opts: { list: string; listType: 'playlist' }): void;
  cuePlaylist(opts: { list: string; listType: 'playlist' }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  setVolume(v: number): void;
  getVideoData(): { title?: string };
  getPlaylist(): string[] | null;
  getPlaylistIndex(): number;
  destroy(): void;
}

export interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      width: string;
      height: string;
      playerVars?: Record<string, number | string>;
      events: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** Load https://www.youtube.com/iframe_api once and resolve with `window.YT`. */
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      script.remove();
      reject(new Error('Could not load the YouTube player'));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

/** Loads the API when `enabled`; returns it once ready. */
export function useYouTubeApi(enabled: boolean): YTNamespace | null {
  const [yt, setYt] = useState<YTNamespace | null>(() => (typeof window !== 'undefined' && window.YT?.Player ? window.YT : null));
  useEffect(() => {
    if (!enabled || yt) return;
    let live = true;
    loadYouTubeApi()
      .then((api) => live && setYt(api))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled, yt]);
  return yt;
}
