import type { Metadata } from 'next';
import { fetchScripts } from '@/lib/scripts';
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

export default async function ScriptsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const params = await searchParams;
  const [scripts, lastUpdated] = await Promise.all([
    fetchScripts(),
    fetchLastUpdated(),
  ]);

  const initialFilter = params.filter === 'free' || params.filter === 'premium' ? params.filter : 'all';
  return <ScriptsClient initialScripts={scripts} lastUpdated={lastUpdated} initialQuery={(params.q ?? '').slice(0, 80)} initialFilter={initialFilter} />;
}
