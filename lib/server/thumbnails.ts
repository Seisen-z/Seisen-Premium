/** Game icon URLs keyed by universe id. WebP is a fraction of the size of Roblox's PNGs. */
export async function fetchGameIcons(universeIds: (string | undefined)[]): Promise<Record<string, string>> {
  const ids = [...new Set(universeIds.filter(Boolean))];
  if (!ids.length) return {};
  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids.join(',')}&returnPolicy=PlaceHolder&size=512x512&format=Webp&isCircular=false`,
      { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return {};
    const { data } = await res.json() as { data?: { targetId: number; imageUrl?: string }[] };
    return Object.fromEntries((data ?? []).filter(i => i.imageUrl).map(i => [String(i.targetId), i.imageUrl!]));
  } catch { return {}; }
}
