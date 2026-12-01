import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Premium',
  description: 'Full access to every Roblox script — no key system, no limits. 1, 3, 6 or 12-month plans.',
  openGraph: {
    title: 'Seisen Premium — No Key System, Full Access',
    description: 'Full access to every Roblox script — no key system, no limits. 1, 3, 6 or 12-month plans.',
  },
  twitter: {
    title: 'Seisen Premium — No Key System, Full Access',
    description: 'Full access to every Roblox script — no key system, no limits. 1, 3, 6 or 12-month plans.',
  },
};

export default function PremiumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
