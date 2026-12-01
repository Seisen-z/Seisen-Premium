'use client';

import { useEffect, useState } from 'react';

const cache = new Map<string, string>();

/** A Roblox game thumbnail for a universe id, fetched through our proxy. */
export default function ThumbImage({ universeId, className = '' }: { universeId?: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(universeId ? cache.get(universeId) ?? null : null);

  useEffect(() => {
    if (!universeId || cache.has(universeId)) return;
    let live = true;
    fetch(`/api/proxy/thumbnails?universeIds=${universeId}`)
      .then(r => r.json())
      .then(d => {
        const found = (d.data ?? [])[0]?.imageUrl as string | undefined;
        if (found) cache.set(universeId, found);
        if (live && found) setUrl(found);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [universeId]);

  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className={'object-cover ' + className} /> : <div aria-hidden="true" className={'animate-pulse bg-raised ' + className} />;
}
