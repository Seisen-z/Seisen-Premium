import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, Crown, KeyRound, Terminal } from 'lucide-react';
import { SITE_URL } from '@/lib/site';
import { fetchScripts, scriptSlug } from '@/lib/scripts';
import CopyLoaderButton from '@/components/scripts/CopyLoaderButton';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

const LOADER = `loadstring(game:HttpGet("https://api.junkie-development.de/api/v1/luascripts/public/8ac2e97282ac0718aeeb3bb3856a2821d71dc9e57553690ab508ebdb0d1569da/download"))()`;

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  const scripts = await fetchScripts().catch(() => []);
  return scripts.map(s => ({ slug: scriptSlug(s.name) })).filter(s => s.slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const scripts = await fetchScripts().catch(() => []);
  const script = scripts.find(s => scriptSlug(s.name) === slug);
  if (!script) return { title: 'Script Not Found' };

  const tier = script.displayType || script.type;
  const description =
    script.description ||
    `Get the latest working ${script.name} Roblox script in Seisen Hub (${tier}). Copy the loader, view features, and start instantly.`;

  return {
    title: `${script.name} Script`,
    description,
    keywords: [
      `${script.name} script`,
      `${script.name} roblox script`,
      `seisen hub ${script.name}`,
      'roblox script hub',
      'seisen hub',
    ],
    alternates: { canonical: `/scripts/${slug}` },
    openGraph: {
      title: `${script.name} Script — Seisen Hub`,
      description,
      url: `${SITE_URL}/scripts/${slug}`,
      type: 'website',
    },
  };
}

export default async function ScriptDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const scripts = await fetchScripts().catch(() => []);
  const script = scripts.find(s => scriptSlug(s.name) === slug);
  if (!script) notFound();

  const working = script.status === 'Working';
  const tier = script.displayType || script.type;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${script.name} Script — Seisen Hub`,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Windows, Android, iOS',
    description: script.description || `Latest working ${script.name} Roblox script in Seisen Hub.`,
    url: `${SITE_URL}/scripts/${slug}`,
    offers: {
      '@type': 'Offer',
      price: tier.toLowerCase().includes('free') ? '0' : '4.99',
      priceCurrency: 'EUR',
    },
  };

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' min-h-screen bg-page font-[family-name:var(--font-reiya-body)] text-[15px] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)]'}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="px-4 pt-14 pb-28 md:pl-24 md:pr-10">
        <div className="mx-auto max-w-4xl space-y-10">
          <Link href="/scripts" className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white">
            <ArrowLeft size={15} aria-hidden="true" /> Back to all scripts
          </Link>

          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + (working ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-500/15 text-red-400')}>
                {script.status}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/75">
                {tier}
              </span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{script.name} Script</h1>
            <p className="max-w-2xl text-white/65">
              {script.description ||
                `Verified ${script.name} script included in Seisen Hub. Always updated and tested before release.`}
            </p>
          </header>

          <section className="rounded-2xl border border-white/10 bg-surface p-6 md:p-8">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-2">
                <Terminal size={16} className="text-primary-300" aria-hidden="true" />
                <h2 className="text-base font-semibold">Script loader</h2>
              </div>
              <CopyLoaderButton code={LOADER} />
            </div>
            <pre className="mt-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-black/30 p-4 font-mono text-xs leading-relaxed text-ink">
              <code>{LOADER}</code>
            </pre>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/getkey"
                className="inline-flex items-center gap-2 rounded-full bg-primary-400 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-primary-300"
              >
                <KeyRound size={15} aria-hidden="true" /> Get Free Key
              </Link>
              <Link
                href="/premium"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-white/85 transition hover:border-white/30"
              >
                <Crown size={15} aria-hidden="true" /> Go Premium (No Key)
              </Link>
            </div>
          </section>

          {script.features && script.features.length > 0 && (
            <section className="rounded-2xl border border-white/10 bg-surface p-6 md:p-8">
              <h2 className="text-lg font-semibold">Features</h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {script.features.map(feature => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-white/80">
                    <Check size={15} className="mt-0.5 shrink-0 text-primary-300" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <ResponsiveBannerAd label={`${script.name} sponsored banner`} />
        </div>
      </div>
    </div>
  );
}
