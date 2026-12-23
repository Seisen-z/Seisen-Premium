import type { Metadata } from 'next';
import { fetchScripts } from '@/lib/scripts';
import { fetchGameIcons } from '@/lib/server/thumbnails';
import ScriptsClient from '@/components/scripts/ScriptsClient';

export const metadata: Metadata = {
  title: 'Roblox Scripts',
  description: 'Browse verified free and premium Roblox scripts in Seisen Hub. Search by game, check working status, and copy the loader instantly.',
  alternates: { canonical: '/scripts' },
};

export const revalidate = 60;

async function fetchLastUpdated(): Promise<string | null> {
  try {
    const res = await fetch(
      'https://api.github.com/repos/Mentos4/roblox/commits?path=gamelist.lua&per_page=1',
      { next: { revalidate: 3600 }, headers: { 'Accept': 'application/vnd.github+json' } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.[0]?.commit?.committer?.date ?? null;
  } catch {
    return null;
  }
}

// Do not read searchParams here: it would make the page render on demand for every visitor.
// ScriptsClient applies ?q= and ?filter= in the browser.
export default async function ScriptsPage() {
  const [scripts, lastUpdated] = await Promise.all([
    fetchScripts(),
    fetchLastUpdated(),
  ]);

  const icons = await fetchGameIcons(scripts.map(s => s.universeId));

  return <ScriptsClient initialScripts={scripts} initialThumbnails={icons} lastUpdated={lastUpdated} />;
}
