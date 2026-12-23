import type { Metadata } from 'next';
import { fontDisplay, fontBody, fontCode } from '@/lib/fonts';
import './globals.css';
import { SITE_URL } from '@/lib/site';
import Dock from '@/components/layout/Dock';
import VisitorTracker from '@/components/layout/VisitorTracker';
import CustomCursor from '@/components/ui/CustomCursor';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import TabTitleAnimation from '@/components/layout/TabTitleAnimation';
import { CartProvider } from '@/lib/client/cart';
import CartBadge from '@/components/ui/CartBadge';
import AdBlockGate from '@/components/AdBlockGate';
import { CornerBannerAd, PopunderAd, SocialBarAd } from '@/components/GetKeyAds';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: './' }, // each page's own address,
  title: { default: 'Seisen — Roblox Script Hub & Tools', template: '%s — Seisen' },
  description: 'Verified Roblox scripts, Seisen Hub free and premium access, Reiya Account Manager, and Trackstat. Always updated and tested before release.',
  keywords: ['roblox scripts', 'seisen hub', 'seisen', 'premium roblox scripts', 'free roblox scripts', 'reiya account manager', 'trackstat'],
  openGraph: {
    type: 'website',
    siteName: 'Seisen',
    url: SITE_URL,
    title: 'Seisen — Roblox Script Hub & Tools',
    description: 'Verified Roblox scripts, Seisen Hub free and premium access, Reiya Account Manager, and Trackstat.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Seisen — Roblox Script Hub & Tools',
    description: 'Verified Roblox scripts, Seisen Hub free and premium access, Reiya Account Manager, and Trackstat.',
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/icon.png', type: 'image/png', sizes: '256x256' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-icon.png',
  },
};

const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'Seisen',
      url: SITE_URL,
      logo: SITE_URL + '/icon.png',
      sameAs: ['https://discord.gg/F4sAf6z8Ph'],
    },
    {
      '@type': 'WebSite',
      name: 'Seisen',
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: SITE_URL + '/scripts?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fontDisplay.variable} ${fontBody.variable} ${fontCode.variable}`} suppressHydrationWarning>
      <body className="min-h-screen" suppressHydrationWarning>
        <CartProvider>
        <ThemeProvider>
          <div className="min-h-screen flex flex-col">
            <TabTitleAnimation />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
            />
            <VisitorTracker />
            <AdBlockGate />
            <SocialBarAd />
            <PopunderAd />
            <CornerBannerAd />
            <CustomCursor />

            {/* Dock */}
            <Dock />

            {/* Floating cart badge */}
            <CartBadge />

            {/* Main Content */}
            <main className="flex-1 pt-14 relative z-10">
              {children}
            </main>
          </div>
        </ThemeProvider>
        </CartProvider>
      </body>
    </html>
  );
}
