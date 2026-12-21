'use client';

import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/stores/player';
import { useYouTubeApi, type YTPlayer } from '@/hooks/useYouTubeApi';

/** Renders the <audio> element and the YouTube player, and keeps both in step with the player store. */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<YTPlayer | null>(null);
  const [ytReady, setYtReady] = useState(false);

  const current = usePlayer((s) => s.tracks.find((t) => t.id === s.currentId) ?? null);
  const playing = usePlayer((s) => s.playing);
  const volume = usePlayer((s) => s.volume);
  const restartTick = usePlayer((s) => s.restartTick);
  const showVideo = usePlayer((s) => s.showVideo);
  const hasYouTube = usePlayer((s) => s.tracks.some((t) => t.kind === 'youtube'));
  const yt = useYouTubeApi(hasYouTube);

  useEffect(() => {
    void usePlayer.getState().load();
  }, []);

  // Uploaded files: one object URL per track, revoked when it changes.
  const fileBlob = current?.kind === 'file' ? current.blob : undefined;
  const fileId = current?.kind === 'file' ? current.id : null;
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!fileBlob || !fileId) {
      el.removeAttribute('src');
      el.load();
      return;
    }
    const url = URL.createObjectURL(fileBlob);
    el.src = url;
    el.volume = usePlayer.getState().volume;
    if (usePlayer.getState().playing) el.play().catch(() => {});
    return () => {
      el.pause();
      el.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [fileBlob, fileId]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !fileBlob) return;
    if (playing) el.play().catch(() => {});
    else el.pause();
  }, [playing, fileBlob]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (ytReady) ytRef.current?.setVolume(Math.round(volume * 100));
  }, [volume, ytReady]);

  const lastTick = useRef(restartTick);
  useEffect(() => {
    if (lastTick.current === restartTick) return;
    lastTick.current = restartTick;
    const el = audioRef.current;
    if (!el || !fileBlob || !usePlayer.getState().playing) return;
    el.currentTime = 0;
    el.play().catch(() => {});
  }, [restartTick, fileBlob]);

  // YouTube player, created the first time a YouTube track exists.
  useEffect(() => {
    if (!yt || !ytHostRef.current || ytRef.current) return;
    const mount = document.createElement('div');
    ytHostRef.current.appendChild(mount);
    const player = new yt.Player(mount, {
      width: '100%',
      height: '100%',
      playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
      events: {
        onReady: () => setYtReady(true),
        onStateChange: (e) => {
          const s = usePlayer.getState();
          const track = s.tracks.find((t) => t.id === s.currentId);
          if (!track || track.kind !== 'youtube') return;
          if (e.data === yt.PlayerState.ENDED) {
            const list = player.getPlaylist();
            // Inside a playlist, YouTube moves to the next video by itself.
            if (track.youtube?.playlistId && !track.youtube.videoId && list && player.getPlaylistIndex() < list.length - 1) return;
            s.next({ fromEnded: true });
          } else if (e.data === yt.PlayerState.PLAYING && track.autoTitle) {
            const title = player.getVideoData().title;
            if (title) void s.rename(track.id, track.youtube?.videoId ? title : `Playlist · ${title}`);
          }
        },
        onError: () => {
          const s = usePlayer.getState();
          const cur = s.tracks.find((t) => t.id === s.currentId);
          if (cur?.kind !== 'youtube') return;
          s.markError(cur.id);
          s.next();
        },
      },
    });
    ytRef.current = player;
    return () => {
      ytRef.current = null;
      setYtReady(false);
      try {
        player.destroy();
      } catch {}
      mount.remove();
    };
  }, [yt]);

  // Drive the YouTube player from the store.
  useEffect(() => {
    const player = ytRef.current;
    if (!ytReady || !player) return;
    let loadedKey: string | null = null;
    let lastPlaying: boolean | null = null;
    const apply = () => {
      const s = usePlayer.getState();
      const track = s.tracks.find((t) => t.id === s.currentId);
      if (!track || track.kind !== 'youtube' || !track.youtube) {
        if (loadedKey) player.stopVideo();
        loadedKey = null;
        lastPlaying = null;
        return;
      }
      const key = `${track.id}:${s.restartTick}`;
      if (key !== loadedKey) {
        loadedKey = key;
        lastPlaying = s.playing;
        const { videoId, playlistId } = track.youtube;
        player.setVolume(Math.round(s.volume * 100));
        if (videoId) (s.playing ? player.loadVideoById : player.cueVideoById).call(player, videoId);
        else if (playlistId) (s.playing ? player.loadPlaylist : player.cuePlaylist).call(player, { list: playlistId, listType: 'playlist' });
        return;
      }
      if (s.playing !== lastPlaying) {
        lastPlaying = s.playing;
        if (s.playing) player.playVideo();
        else player.pauseVideo();
      }
    };
    apply();
    return usePlayer.subscribe(apply);
  }, [ytReady]);

  const showingVideo = showVideo && current?.kind === 'youtube';
  return (
    <>
      <audio
        ref={audioRef}
        preload="auto"
        onEnded={() => usePlayer.getState().next({ fromEnded: true })}
        onError={() => {
          const s = usePlayer.getState();
          if (!s.currentId || current?.kind !== 'file' || !fileBlob) return;
          s.markError(s.currentId);
          s.next();
        }}
      />
      <div
        ref={ytHostRef}
        aria-hidden={!showingVideo}
        className={
          showingVideo
            ? 'fixed bottom-24 left-4 z-[35] aspect-video w-72 overflow-hidden rounded-2xl border border-white/10 shadow-2xl [&_iframe]:size-full'
            : 'pointer-events-none fixed -left-[10000px] top-0 h-[200px] w-[200px] overflow-hidden opacity-0 [&_iframe]:size-full'
        }
      />
    </>
  );
}
