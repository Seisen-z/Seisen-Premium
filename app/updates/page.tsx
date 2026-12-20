import type { Metadata } from 'next';
import { supabase } from '@/lib/server/db';
import UpdatesGrid, { type Update } from './UpdatesGrid';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

export const metadata: Metadata = {
  title: 'Updates & Changelog',
  description: 'Latest Seisen Hub script patches, new Roblox game additions, and announcements.',
  alternates: { canonical: '/updates' },
};

async function fetchUpdates(): Promise<Update[]> {
  try {
    const { data } = await supabase
      .from('site_updates')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    return (data as Update[]) ?? [];
  } catch {
    return [];
  }
}

export const revalidate = 60;

export default async function UpdatesPage() {
  const updates = await fetchUpdates();

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' min-h-screen bg-page font-[family-name:var(--font-reiya-body)] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)]'}>
      <div className="px-4 pt-14 pb-28 md:pl-24 md:pr-10">
        <div className="mx-auto max-w-5xl">
          <header className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-300/80">Changelog</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Updates &amp; announcements</h1>
            <p className="mt-3 max-w-xl text-white/60">Script patches, new additions and hub news, all in one place.</p>
          </header>
          <UpdatesGrid updates={updates} />
          <div className="mt-12">
            <ResponsiveBannerAd label="Updates sponsored banner" />
          </div>
        </div>
      </div>
    </div>
  );
}
