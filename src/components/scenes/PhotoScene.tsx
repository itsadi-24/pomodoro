'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import { Night } from './Night';
import { sceneRoot, type SceneProps } from './art';

/** Object URL for a stored photo; revoked when the id changes or on unmount. `null` = missing. */
export function usePhotoUrl(photoId: string | null): string | null | undefined {
  const [state, setState] = useState<{ id: string | null; url: string | null } | null>(null);
  useEffect(() => {
    if (!photoId) return;
    let url: string | null = null;
    let cancelled = false;
    void db.photos
      .get(photoId)
      .then((p) => {
        if (cancelled) return;
        url = p ? URL.createObjectURL(p.blob) : null;
        setState({ id: photoId, url });
      })
      .catch(() => !cancelled && setState({ id: photoId, url: null }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photoId]);
  if (!photoId) return null;
  // undefined while loading the current id.
  return state?.id === photoId ? state.url : undefined;
}

/** The user's own photo, cropped to fill. Falls back to Night if the photo is gone. */
export function PhotoScene({ photoId, preview }: SceneProps & { photoId: string | null }) {
  const url = usePhotoUrl(photoId);
  if (url === null) return <Night preview={preview} />;
  return (
    <div className={`${sceneRoot} bg-[#070a14]`}>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- blob URL, nothing for next/image to optimise
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      )}
    </div>
  );
}
