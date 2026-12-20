import type { Metadata } from 'next';
import Image from 'next/image';
import {
  ArrowDown, Boxes, Check, ChevronDown, Clock, Cloud, Download, GripVertical, KeyRound, Languages, Layers,
  LockKeyhole, PanelLeftClose, RefreshCw, ShieldCheck, Sparkles, Star, Users, Wrench,
} from 'lucide-react';
import { downloadPath, latestReiyaRelease } from '@/lib/server/reiya-release';
import { REIYA_PLANS, REIYA_PURCHASE_ID, isReiyaPlan } from '@/lib/reiya-purchase';
import { reiyaBillingMode, reiyaCheckoutEnabled, reiyaPrepaidEnabled } from '@/lib/server/reiya-purchase';
import { reiyaCryptoEnabled, reiyaRobuxItem } from '@/lib/server/reiya-prepaid';
import ReiyaCheckout from './ReiyaCheckout';
import FeatureCycle from './_components/FeatureCycle';
import Logo3D from './_components/Logo3D';
import { hubThumbnails } from './_components/thumbnails';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { reiyaBody, reiyaHeading } from './_components/fonts';

export const metadata: Metadata = {
  title: 'Reiya Account Manager — Free Roblox Account Manager for Windows',
  description: 'Reiya is a free Windows Roblox account manager to save, organize, launch multiple accounts at once, and back them up safely with AES-256 encryption. Pro holds 50 accounts; Business is unlimited with encrypted cloud backup.',
  keywords: [
    'roblox account manager',
    'free roblox account manager',
    'roblox alt manager',
    'roblox multi instance launcher',
    'reiya account manager',
    'reiya roblox',
    'windows roblox launcher',
  ],
  alternates: { canonical: '/reiya' },
  openGraph: {
    type: 'website',
    url: 'https://seisen.store/reiya',
    title: 'Reiya Account Manager — Free Roblox Account Manager',
    description: 'Save, organize, and launch all your Roblox accounts from one fast, encrypted Windows app.',
    images: ['/reiya/screens/home.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Reiya Account Manager — Free Roblox Account Manager',
    description: 'Save, organize, and launch all your Roblox accounts from one fast, encrypted Windows app.',
    images: ['/reiya/screens/home.webp'],
  },
};

export const revalidate = 120;

/** Public stats from the Reiya app's own telemetry (the same numbers the app shows). */
async function liveStats() {
  const get = (name: string) => fetch('https://hmrypwvgyapyvpmdsstu.supabase.co/functions/v1/' + name, {
    next: { revalidate: 120 }, signal: AbortSignal.timeout(5000),
  }).then(r => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ count?: unknown; average?: unknown } | null>;
  const [live, rating] = await Promise.all([get('live-count'), get('rating-stats')]);
  return {
    online: typeof live?.count === 'number' ? live.count : null,
    rating: typeof rating?.average === 'number' && typeof rating.count === 'number' && rating.count > 0
      ? { average: rating.average, count: rating.count } : null,
  };
}

const FAQ = [
  { q: 'Is Reiya free?', a: 'Yes. Reiya is free for up to 20 accounts, with every launcher, Hub, Bootstrapper and Utilities feature included. Pro and Business raise the account limit, add cloud backup, and let the built-in Account Generator run more often.' },
  { q: 'What is the Account Generator?', a: 'A tool inside Reiya that creates Roblox alt accounts for you and adds them straight to your account list. Free can generate 1 account every 3 days, Pro 2 accounts every day, and Business 5 accounts every 5 hours. Nothing extra to install: it uses the Chrome already on your PC.' },
  { q: 'Is it safe to store my accounts in Reiya?', a: 'Your accounts stay on your PC. Reiya encrypts them with AES-256-GCM, and the key is protected by Windows (DPAPI), so only your Windows user can unlock it. You can also lock the vault with your own password. Business backups are encrypted on your PC before they are uploaded.' },
  { q: "What's the difference between Pro and Business?", a: 'Pro (€4.99/month) holds up to 50 accounts. Business (€9.99/month) has no account limit and adds encrypted cloud backup and restore, so you can move to another PC without starting over.' },
  { q: 'Can I use my key on more than one PC?', a: 'Yes. One Pro or Business key can be activated on up to three computers.' },
  { q: 'What happens if I cancel or downgrade?', a: 'Cancel any time in PayPal; your plan stays active until the end of the month you paid for. Accounts you already saved are never deleted. You just cannot add more than your plan allows.' },
  { q: 'How do updates work?', a: 'Reiya checks for updates every hour and downloads them in the background. When one is ready, press Restart Reiya and it installs in a few seconds. Every update is signed and checked before it installs.' },
];

export default async function ReiyaPage({ searchParams }: { searchParams: Promise<{ purchase?: string | string[]; cancelled?: string | string[]; plan?: string | string[] }> }) {
  const [release, query, stats, thumbs] = await Promise.all([
    latestReiyaRelease().catch(() => null), searchParams, liveStats(), hubThumbnails(),
  ]);
  const purchaseId = typeof query.purchase === 'string' && REIYA_PURCHASE_ID.test(query.purchase) ? query.purchase : undefined;
  const initialPlan = isReiyaPlan(query.plan) ? query.plan : undefined;
  const downloadHref = release ? downloadPath(release) : '#download';

  const reiyaJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'Reiya Account Manager',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Windows 10, Windows 11',
        softwareVersion: release?.version,
        url: 'https://seisen.store/reiya',
        screenshot: 'https://seisen.store/reiya/screens/home.webp',
        description: 'Free Windows Roblox account manager to save, organize, launch multiple accounts at once, and back them up with AES-256-GCM encryption.',
        offers: [
          { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'EUR' },
          { '@type': 'Offer', name: 'Pro', price: '4.99', priceCurrency: 'EUR' },
          { '@type': 'Offer', name: 'Business', price: '9.99', priceCurrency: 'EUR' },
        ],
        ...(stats.rating ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(stats.rating.average.toFixed(1)),
            ratingCount: stats.rating.count,
            bestRating: 5,
            worstRating: 1,
          },
        } : {}),
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ.map(item => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' relative overflow-x-clip bg-[#0e0f10] font-[family-name:var(--font-reiya-body)] text-[15px] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)] [&_h3]:font-[family-name:var(--font-reiya-heading)]'}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reiyaJsonLd) }} />
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative px-4 pt-6 md:pt-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%]">
          <div className="absolute inset-0 bg-[radial-gradient(60%_70%_at_8%_100%,rgba(20,184,166,0.65),transparent_70%),radial-gradient(55%_65%_at_95%_100%,rgba(34,211,238,0.5),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.22)_1px,transparent_1px)] [background-size:9px_9px] [mask-image:linear-gradient(to_top,black,transparent_75%)]" />
        </div>

        <div className="relative mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70">
            <Image src="/reiya-logo.png" alt="" width={14} height={14} /> Reiya Account Manager {release ? 'v' + release.version : ''}
          </span>
          <h1 className="mt-4 text-3xl leading-[1.1] font-bold tracking-tight md:text-[2.4rem]">
            Every Roblox account.<br className="hidden sm:block" /> <em>One launcher.</em>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/65">
            Reiya lets you save, organize and launch all your Roblox accounts at once, track your playtime and keep everything backed up, from one Windows app.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a href={downloadHref} className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/85">
              <Download size={16} aria-hidden="true" /> Download for Windows
            </a>
            <a href="#reiya-premium" className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-[#141516] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.06]">
              <Sparkles size={16} aria-hidden="true" /> See plans
            </a>
          </div>
        </div>

        <div className="relative mx-auto mt-7 max-w-[min(56rem,calc((100svh_-_23.5rem)_*_1.6))] min-w-0 pb-14 md:pb-20">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d0e10] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]">
            <Image src="/reiya/screens/home.webp" alt="Reiya Home: accounts, live sessions and pinned games" width={1600} height={1000} priority sizes="(min-width: 1024px) 896px, 100vw" className="h-auto w-full" />
          </div>
        </div>
      </section>

      {/* ── What is Reiya ───────────────────────────────────── */}
      <section className="relative overflow-hidden px-4 py-28 md:py-40">
        <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-center gap-4 [perspective:1400px]">
          {[0, 1, 2, 3].map(row => (
            <div
              key={row}
              className="flex shrink-0 gap-4 opacity-45"
              style={{ transform: `translateX(${row % 2 ? -6 : -14}%) rotateX(8deg)` }}
            >
              {Array.from({ length: 9 }, (_, i) => thumbs[(row * 9 + i) % Math.max(thumbs.length, 1)]).filter(Boolean).map((game, i) => (
                <Image
                  key={row + '-' + i}
                  src={game.url}
                  alt=""
                  width={384}
                  height={216}
                  sizes="(min-width: 768px) 16vw, 40vw"
                  className={'aspect-video w-[40vw] shrink-0 rounded-lg object-cover shadow-2xl md:w-[16vw] ' + ((row + i) % 3 === 0 ? 'brightness-75' : 'brightness-50')}
                />
              ))}
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_45%_60%_at_center,rgba(14,15,16,0.9),rgba(14,15,16,0.55)_70%,rgba(14,15,16,0.85))]" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0e0f10] to-transparent" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0e0f10] to-transparent" />
        <div className="relative mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">What is Reiya?</h2>
          <p className="mt-5 leading-relaxed text-white/75">
            Juggling Roblox accounts shouldn&apos;t mean logging in and out all day. We built Reiya so you can keep every account a click away, run them side by side, and never lose them when you switch PCs.
          </p>
          <p className="mt-4 leading-relaxed text-white/75">Free for up to 20 accounts, in 9 languages.</p>
          <a href={downloadHref} className="mt-8 inline-flex items-center gap-2.5 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/85">
            <Download size={16} aria-hidden="true" /> Download for Windows
          </a>
        </div>
      </section>

      {/* ── Features bento ──────────────────────────────────── */}
      <section id="features" className="px-4 py-20 md:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-white/70"><Sparkles size={13} aria-hidden="true" /> It keeps getting better</p>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight md:text-3xl">Everything your accounts need</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/60">A fast account manager, a launcher and a toolbox for Roblox, all in one app.</p>
          </div>

          <div className="mt-12 grid gap-3 md:grid-cols-6">
            <Bento className="md:col-span-3" title="Multi-instance" text="Run many Roblox windows at once, each signed in to a different account, and watch every live session from Home.">
              <Shot src="/reiya/screens/home.webp" alt="Reiya Home with three accounts running" className="top-8 left-8 w-[115%] [transform:perspective(1100px)_rotateY(-14deg)_rotateX(6deg)]" />
            </Bento>
            <Bento className="md:col-span-3" title="Encrypted vault" text="Every account is encrypted on your PC with AES-256-GCM, locked to your Windows user or your own password.">
              <Shot src="/reiya/screens/accounts.webp" alt="The Reiya Accounts page" className="top-6 left-10 w-[110%]" />
              <span className="absolute right-5 bottom-5 inline-flex items-center gap-1.5 rounded-lg border border-teal-300/30 bg-[#0b1615]/90 px-2.5 py-1.5 text-xs font-medium text-teal-100 backdrop-blur"><LockKeyhole size={13} aria-hidden="true" /> AES-256-GCM</span>
            </Bento>

            <Bento className="md:col-span-2" title="Server browser" text="See every live server with its players and ping, and pick the one you want to join.">
              <Shot src="/reiya/screens/servers.webp" alt="Live servers for a game in Reiya" className="top-5 left-6 w-[105%]" />
            </Bento>
            <Bento className="md:col-span-4" highlight title="Cloud backup" text="Business backs up your accounts, games and settings, encrypted, so you can pick up right where you left off on another PC.">
              <Shot src="/reiya/screens/plans.webp" alt="Reiya plans with Business selected" className="top-6 left-6 w-[62%]" />
              <div aria-hidden="true" className="absolute top-1/2 right-[9%] -translate-y-1/2">
                <div className="absolute inset-0 scale-150 rounded-full bg-cyan-400/35 blur-3xl" />
                <Cloud size={120} strokeWidth={1.1} className="relative fill-cyan-400/25 text-cyan-200" />
              </div>
            </Bento>

            <Bento className="md:col-span-4" title="Seisen Hub" text={`Browse ${thumbs.length || "the"} supported games and their scripts, pin your favourites and launch straight into them.`}>
              <Shot src="/reiya/screens/hub.webp" alt="The Seisen Hub inside Reiya" className="top-6 left-6 w-[100%]" />
            </Bento>
            <Bento className="md:col-span-2" title="Playtime tracking" text="See how long each account played, with session history and a daily goal.">
              <div className="grid h-full place-items-center">
                <div className="relative">
                  <div className="absolute inset-0 rounded-full bg-teal-400/20 blur-2xl" />
                  <Clock size={92} strokeWidth={1.1} className="relative text-white/75" aria-hidden="true" />
                </div>
              </div>
            </Bento>

            <Bento className="md:col-span-2" title="Auto-rejoin" text="A watchdog relaunches accounts that crash or disconnect, and can alert you on Discord.">
              <div className="grid h-full place-items-center">
                <RefreshCw size={84} strokeWidth={1.1} className="text-white/70 motion-safe:animate-[spin_10s_linear_infinite]" aria-hidden="true" />
              </div>
            </Bento>
            <Bento className="md:col-span-4" title="Bootstrapper" text="Install, update or repair Roblox, choose which launcher opens it, and tune FastFlags, right from Reiya.">
              <Shot src="/reiya/screens/bootstrapper.webp" alt="The Reiya Bootstrapper" className="top-10 left-6 w-[108%]" />
            </Bento>
          </div>
        </div>
      </section>

      {/* ── New in 1.2.4 ────────────────────────────────────── */}
      <section className="relative px-4 py-20 md:py-28">
        <div aria-hidden="true" className="absolute top-24 left-0 hidden w-[calc((100vw_-_64rem)/2_-_1.5rem)] flex-col gap-2 xl:flex">
          {['#2dd4bf', '#22d3ee', '#38bdf8', '#a9b0f2', '#6471e0'].map(c => <span key={c} className="h-2 rounded-r-full" style={{ background: c }} />)}
        </div>
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-2 md:gap-14">
          <div className="md:sticky md:top-28 md:self-start">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70">New in Reiya 1.2.4</span>
            <h2 className="mt-5 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">
              Your accounts, <span className="text-teal-300">finally</span> in order.
            </h2>
            <p className="mt-5 leading-relaxed text-white/65">
              Sort accounts your way, update without waiting, and fold the sidebar away when you need room. Reiya 1.2.4 is the smoothest version yet.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-2">
              {[
                [Users, 'Free', '20 accounts'], [Layers, 'Pro', '50 accounts'],
                [Cloud, 'Business', 'Unlimited + cloud'], [Languages, 'Languages', '9 built in'],
                [KeyRound, 'One key', 'Up to 3 PCs'], [ShieldCheck, 'Updates', 'Signed'],
              ].map(([Icon, title, sub]) => {
                const I = Icon as typeof Users;
                return (
                  <div key={String(title)} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
                    <I size={16} className="text-white/60" aria-hidden="true" />
                    <span><span className="block text-xs font-medium">{String(title)}</span><span className="block text-[11px] text-white/45">{String(sub)}</span></span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <Showcase title="Drag to sort" text="Drag accounts on Home into your own order. The same order shows on the Accounts page.">
              <div className="space-y-1.5 p-5">
                {['SeisenMain', 'FarmAlt_02', 'TraderReiya'].map((name, i) => (
                  <div key={name} className={'flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-[11px] ' +
                    (i === 1 ? 'translate-x-3 -rotate-1 border-teal-300/50 bg-teal-400/10 shadow-lg' : 'border-white/[0.06] bg-white/[0.03]')}>
                    <GripVertical size={12} className="text-white/40" aria-hidden="true" />
                    <span className="size-5 rounded-full bg-gradient-to-br from-teal-300 to-cyan-600" /> {name}
                  </div>
                ))}
              </div>
            </Showcase>
            <Showcase title="Background updates" text="Updates download while you play. Watch the progress live, then restart Reiya in a few seconds.">
              <div className="grid h-full place-items-center p-5">
                <div className="w-full max-w-60 rounded-lg border border-teal-400/25 bg-teal-400/[0.07] p-3">
                  <div className="flex justify-between text-[11px]"><span className="font-semibold">Downloading update</span><span className="font-mono text-teal-200">64%</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[64%] rounded-full bg-gradient-to-r from-teal-300 to-cyan-400" /></div>
                  <p className="mt-2 text-[10px] text-white/50">Keep using Reiya while it downloads.</p>
                </div>
              </div>
            </Showcase>
            <Showcase title="Collapsible sidebar" text="Fold the sidebar into a slim icon bar with one click or Ctrl+B.">
              <div className="flex h-full items-center justify-center gap-3 p-5">
                <div className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-[#141516] p-1.5">
                  {[Users, Boxes, Wrench, Sparkles].map((Icon, i) => (
                    <span key={i} className={'grid size-7 place-items-center rounded-md ' + (i === 0 ? 'bg-white/10 text-white' : 'text-white/45')}><Icon size={13} aria-hidden="true" /></span>
                  ))}
                </div>
                <PanelLeftClose size={18} className="text-white/40" aria-hidden="true" />
                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-white/60">Ctrl + B</span>
              </div>
            </Showcase>
          </div>
        </div>
      </section>

      {/* ── Business, with the 3D logo ──────────────────────── */}
      <section className="relative overflow-hidden px-4 py-20 md:py-28">
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-0 h-[480px] w-[480px] -translate-x-1/3 -translate-y-1/2 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
          <div className="relative aspect-square w-full">
            <Logo3D className="absolute inset-0 h-full w-full" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_3px,rgba(14,15,16,0.35)_3px,rgba(14,15,16,0.35)_4px)]" />
          </div>
          <div>
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/30 bg-teal-400/10 px-3.5 py-1.5 text-sm text-teal-200">
                <Star size={14} aria-hidden="true" /> For just €{REIYA_PLANS.business.amount} / month
              </span>
              <h2 className="mt-5 text-3xl font-semibold tracking-tight md:text-4xl">
                Reiya <span className="bg-gradient-to-r from-cyan-300 to-teal-300 bg-clip-text text-transparent">Business</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md leading-relaxed text-white/65">
                Take Reiya further with Business: double the accounts of Pro, plus encrypted cloud backups of everything.
              </p>
            </div>
            <div className="mt-8"><FeatureCycle /></div>
            <div className="mt-8 text-center">
              <a href="#reiya-premium" className="inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 font-semibold text-black transition hover:bg-white/85">
                Get Reiya Business <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── Live numbers ────────────────────────────────────── */}
      <section className="px-4 py-20 md:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 text-xs text-white/60"><Users size={13} aria-hidden="true" /> Growing community</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">Reiya by the numbers</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/60">Live from the Reiya app, updated every couple of minutes.</p>
          <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
            {[
              stats.online !== null ? [String(stats.online), 'Online right now', true] : null,
              stats.rating ? [stats.rating.average.toFixed(1) + ' ★', stats.rating.count + ' rating' + (stats.rating.count === 1 ? '' : 's'), true] : null,
              ['∞', 'Accounts on Business', false],
              ['9', 'Languages', false],
              ['3', 'PCs per key', false],
              ['€0', 'To get started', false],
            ].filter((s): s is [string, string, boolean] => s !== null).map(([value, label, live]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="mt-1 text-xs text-white/50">{label}</dt>
                <dd className="flex items-center justify-center gap-2.5 text-3xl font-semibold tracking-tight md:text-4xl">
                  <span className={'size-1.5 rounded-full ' + (live ? 'bg-teal-300 motion-safe:animate-pulse' : 'bg-white/40')} aria-hidden="true" />
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Plans + checkout ────────────────────────────────── */}
      <section id="reiya-premium" aria-labelledby="reiya-plans" className="scroll-mt-20 px-4 py-20 md:py-28">
        <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1.1fr_1fr] md:items-start">
          <div>
            <h2 id="reiya-plans" className="text-2xl font-semibold tracking-tight md:text-3xl">Pick your plan</h2>
            <p className="mt-3 max-w-md text-white/60">Start free. Upgrade when you need more accounts or want your setup backed up.</p>
            <div className="mt-8 overflow-hidden rounded-xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.04] text-xs text-white/60">
                  <tr><th className="px-4 py-3 font-medium"> </th><th className="px-3 py-3 font-medium">Free</th><th className="px-3 py-3 font-medium">Pro</th><th className="px-3 py-3 font-medium text-teal-200">Business</th></tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-white/75">
                  <tr><td className="px-4 py-3 text-white/55">Price</td><td className="px-3">€0</td><td className="px-3">€{REIYA_PLANS.pro.amount}/mo</td><td className="px-3">€{REIYA_PLANS.business.amount}/mo</td></tr>
                  <tr><td className="px-4 py-3 text-white/55">Accounts</td><td className="px-3">20</td><td className="px-3">{REIYA_PLANS.pro.accounts}</td><td className="px-3">{REIYA_PLANS.business.accounts ?? 'Unlimited'}</td></tr>
                  <tr><td className="px-4 py-3 text-white/55">All app features</td><Yes /><Yes /><Yes /></tr>
                  <tr><td className="px-4 py-3 text-white/55">Account Generator</td><td className="px-3">1 / 3 days</td><td className="px-3">2 / day</td><td className="px-3">5 / 5 hours</td></tr>
                  <tr><td className="px-4 py-3 text-white/55">Cloud backup &amp; restore</td><No /><No /><Yes /></tr>
                  <tr><td className="px-4 py-3 text-white/55">PCs per key</td><td className="px-3">-</td><td className="px-3">3</td><td className="px-3">3</td></tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-xs text-white/45">Billed monthly through PayPal. Cancel any time. <a href="/reiya/policies" className="underline underline-offset-4 hover:text-white">Subscription terms</a></p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#141516] p-5 md:p-6">
            <ReiyaCheckout
              checkoutEnabled={reiyaCheckoutEnabled()}
              sandbox={reiyaBillingMode() === 'sandbox'}
              purchaseId={purchaseId}
              cancelled={query.cancelled === '1'}
              initialPlan={initialPlan}
              prepaidEnabled={reiyaPrepaidEnabled()}
              cryptoEnabled={reiyaCryptoEnabled()}
              robux={{
                pro: robuxOption('pro'),
                business: robuxOption('business'),
              }}
            />
          </div>
        </div>
      </section>

      {/* ── Download ────────────────────────────────────────── */}
      <section id="download" aria-labelledby="reiya-download" className="scroll-mt-20 px-4 py-20 md:py-28">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
          <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#0f766e_0%,#0e7490_45%,#1e293b_100%)]">
            <div aria-hidden="true" className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0,transparent_38px,rgba(255,255,255,0.07)_38px,rgba(255,255,255,0.07)_76px)]" />
            <Image src="/reiya-logo.png" alt="" width={150} height={150} className="relative opacity-90 drop-shadow-[0_10px_30px_rgba(0,0,0,0.5)]" />
          </div>
          <div className="text-center md:text-left">
            <h2 id="reiya-download" className="text-2xl font-semibold tracking-tight md:text-3xl">Download Reiya</h2>
            <p className="mt-4 leading-relaxed text-white/65">
              Run the installer and follow the steps. After that, Reiya keeps itself up to date.
            </p>
            {release ? (
              <>
                <a href={downloadPath(release)} className="mt-7 inline-flex items-center gap-2.5 rounded-md bg-white px-6 py-3 font-semibold text-black transition hover:bg-white/85">
                  <Download size={18} aria-hidden="true" /> Download installer
                </a>
                <p className="mt-4 text-sm text-white/45">
                  Version {release.version} · Windows · Free
                  {release.checksums && <> · <a href={downloadPath(release, release.checksums)} className="underline underline-offset-4 hover:text-white">SHA-256 checksum</a></>}
                </p>
              </>
            ) : (
              <p className="mt-7 text-sm text-white/55">The Windows installer is not available on Seisen yet.</p>
            )}
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────── */}
      <section aria-labelledby="reiya-faq" className="px-4 py-20 md:py-28">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <h2 id="reiya-faq" className="text-2xl font-semibold tracking-tight md:text-3xl">Frequently asked questions</h2>
            <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {FAQ.map(({ q, a }, i) => (
                <details key={q} className="group py-4" open={i === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white/90 [&::-webkit-details-marker]:hidden">
                    {q}
                    <ChevronDown size={16} className="shrink-0 text-white/50 transition group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-white/60">{a}</p>
                </details>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="relative hidden aspect-square overflow-hidden rounded-2xl bg-[linear-gradient(160deg,#164e63,#0f172a_55%,#134e4a)] md:grid md:place-items-center">
            <div className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0,transparent_46px,rgba(255,255,255,0.06)_46px,rgba(255,255,255,0.06)_92px)]" />
            <span className="relative text-[9rem] leading-none font-bold text-white/15">?</span>
          </div>
        </div>
      </section>

      {/* ── Sponsored banner ────────────────────────────────── */}
      <section className="px-4 py-10">
        <ResponsiveBannerAd label="Reiya sponsored banner" />
      </section>

      {/* ── Closing band ────────────────────────────────────── */}
      <section className="relative overflow-hidden px-4 py-14 text-center">
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgba(20,184,166,0.55),rgba(14,15,16,0))]" />
        <p className="relative text-sm font-semibold tracking-wide text-white/90">The account manager made for Roblox players.</p>
      </section>
    </div>
  );
}

/** The Robux price and Roblox item link for a plan, or null while the owner has not configured it. */
function robuxOption(plan: 'pro' | 'business') {
  const item = reiyaRobuxItem(plan);
  return item ? { price: item.price, url: 'https://www.roblox.com/catalog/' + item.itemId } : null;
}

function Bento({ title, text, className = '', highlight = false, children }: {
  title: string; text: string; className?: string; highlight?: boolean; children: React.ReactNode;
}) {
  return (
    <div className={'group overflow-hidden rounded-xl border bg-[#141516] transition hover:border-white/20 ' +
      (highlight ? 'border-cyan-300/40 shadow-[0_0_40px_-12px_rgba(34,211,238,0.45)] ' : 'border-white/10 ') + className}>
      <div className="relative h-56 overflow-hidden bg-[radial-gradient(120%_100%_at_50%_0%,rgba(45,212,191,0.14),transparent_70%)]">
        {children}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#141516] to-transparent" />
      </div>
      <p className="px-4 pt-1 pb-4 text-sm leading-relaxed text-white/55"><strong className="font-semibold text-white">{title}.</strong> {text}</p>
    </div>
  );
}

/** A real Reiya screenshot inside a feature card, framed like a window. */
function Shot({ src, alt, className }: { src: string; alt: string; className: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={750}
      sizes="(min-width: 768px) 560px, 100vw"
      className={'absolute h-auto max-w-none rounded-lg border border-white/10 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.8)] transition duration-500 group-hover:-translate-y-1 ' + className}
    />
  );
}

function Showcase({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#141516]">
      <div className="h-40 border-b border-white/[0.06] bg-[radial-gradient(100%_100%_at_50%_0%,rgba(34,211,238,0.08),transparent_70%)]">{children}</div>
      <div className="p-4">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-white/55">{text}</p>
      </div>
    </div>
  );
}

function Yes() {
  return <td className="px-3"><Check size={16} className="text-teal-300" aria-label="Included" /></td>;
}

function No() {
  return <td className="px-3 text-white/30" aria-label="Not included">-</td>;
}
