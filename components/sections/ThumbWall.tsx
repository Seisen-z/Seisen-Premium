'use client';

import { useEffect, useState } from 'react';

/** A tilted wall of script thumbnails, used as a background (same idea as the Reiya page). */
export default function ThumbWall({ universeIds }: { universeIds: string[] }) {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    const ids = [...new Set(universeIds)].slice(0, 100);
    if (!ids.length) return;
    fetch(`/api/proxy/thumbnails?universeIds=${ids.join(',')}`)
      .then(r => r.json())
      .then(d => setUrls((d.data ?? []).map((item: { imageUrl?: string }) => item.imageUrl).filter(Boolean)))
      .catch(() => {});
  }, [universeIds]);

  if (!urls.length) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-center gap-4 [perspective:1400px]">
      {[0, 1, 2, 3].map(row => (
        <div key={row} className="flex shrink-0 gap-4 opacity-45" style={{ transform: `translateX(${row % 2 ? -6 : -14}%) rotateX(8deg)` }}>
          {Array.from({ length: 9 }, (_, i) => urls[(row * 9 + i) % urls.length]).map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={row + '-' + i} src={url} alt="" loading="lazy"
              className={'aspect-video w-[40vw] shrink-0 rounded-lg object-cover shadow-2xl md:w-[16vw] ' + ((row + i) % 3 === 0 ? 'brightness-75' : 'brightness-50')} />
          ))}
        </div>
      ))}
    </div>
  );
}
