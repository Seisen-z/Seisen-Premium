import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Premium',
  description: 'Full access to every Roblox script — no key system, no limits. 1-week, 1-month or lifetime keys.',
  openGraph: {
    title: 'Seisen Premium — No Key System, Full Access',
    description: 'Full access to every Roblox script — no key system, no limits. 1-week, 1-month or lifetime keys.',
  },
  twitter: {
    title: 'Seisen Premium — No Key System, Full Access',
    description: 'Full access to every Roblox script — no key system, no limits. 1-week, 1-month or lifetime keys.',
  },
};

export default function PremiumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
