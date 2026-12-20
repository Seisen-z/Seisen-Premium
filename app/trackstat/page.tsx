import type { Metadata } from 'next';
import TrackstatPanel from './TrackstatPanel';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { savedTheme } from './themeServer';

export const metadata: Metadata = { title: 'Trackstat | Seisen Hub', description: 'Connect your library and follow your Pet Simulator 99 inventory and daily gains.' };

export default async function TrackstatPage() {
  return (
    <>
      <TrackstatPanel initialTheme={await savedTheme()} />
      <div className="px-4 pb-12 pt-4">
        <ResponsiveBannerAd label="Trackstat sponsored banner" />
      </div>
    </>
  );
}
