import type { Metadata } from 'next';
import { fontDisplay, fontBody, fontCode } from '@/lib/fonts';
import './globals.css';
import Dock from '@/components/layout/Dock';
import VisitorTracker from '@/components/layout/VisitorTracker';
import CustomCursor from '@/components/ui/CustomCursor';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import TabTitleAnimation from '@/components/layout/TabTitleAnimation';
import { CartProvider } from '@/lib/client/cart';
import CartBadge from '@/components/ui/CartBadge';

export const metadata: Metadata = {
  metadataBase: new URL('https://seisen.store'),
  title: { default: 'Seisen', template: '%s — Seisen' },
  description: 'Premium Roblox scripts for enhanced gaming. Free access available — no sign-up required.',
  keywords: 'roblox scripts, seisen, premium scripts, roblox hub, free scripts, roblox exploit',
  openGraph: {
    type: 'website',
    siteName: 'Seisen',
    title: 'Seisen — Premium Roblox Scripts',
    description: 'Premium Roblox scripts for enhanced gaming. Free access available — no sign-up required.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Seisen — Premium Roblox Scripts',
    description: 'Premium Roblox scripts for enhanced gaming. Free access available — no sign-up required.',
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
    other: { rel: 'apple-touch-icon-precomposed', url: '/favicon.ico' },
  },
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
            <VisitorTracker />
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
