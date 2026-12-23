import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, Check, Crown, KeyRound, Play, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { fetchScripts } from '@/lib/scripts';
import { fetchVideos } from '@/lib/videos';
import { getRecentTestimonials } from '@/lib/testimonials';
import { PREMIUM_PLANS, PREMIUM_PLAN_ORDER, paymentMethodsText } from '@/lib/premium-plans';
import { fetchGameIcons } from '@/lib/server/thumbnails';
import ThumbImage from '@/components/home/ThumbImage';
import TestimonialSlider from '@/components/home/TestimonialSlider';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

interface DiscordMember { id: string; username: string; avatar_url: string; }
interface DiscordStats  { memberCount: number; members: DiscordMember[]; }

const DISCORD_GUILD_ID = '1333251917098520628';

async function fetchDiscordStats(): Promise<DiscordStats> {
  try {
    const [inviteRes, widgetRes] = await Promise.all([
      fetch('https://discord.com/api/v10/invites/F4sAf6z8Ph?with_counts=true', { next: { revalidate: 300 } }),
      fetch(`https://discord.com/api/guilds/${DISCORD_GUILD_ID}/widget.json`,   { next: { revalidate: 300 } }),
    ]);
    const memberCount = inviteRes.ok ? ((await inviteRes.json()).approximate_member_count ?? 0) : 0;
    const members: DiscordMember[] = widgetRes.ok
      ? ((await widgetRes.json()).members ?? []).slice(0, 5).map((m: DiscordMember) => ({ id: m.id, username: m.username, avatar_url: m.avatar_url }))
      : [];
    return { memberCount, members };
  } catch { return { memberCount: 0, members: [] }; }
}

async function fetchRecentlyUpdatedGameNames(): Promise<string[]> {
  try {
    const { supabase } = await import('@/lib/server/db');
    const { data } = await supabase
      .from('site_updates')
      .select('game_name')
      .not('game_name', 'is', null)
      .order('created_at', { ascending: false })
      .limit(30);
    // Deduplicate while preserving most-recent-first order
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const row of data ?? []) {
      if (row.game_name && !seen.has(row.game_name)) {
        seen.add(row.game_name);
        ordered.push(row.game_name);
      }
    }
    return ordered;
  } catch {
    return [];
  }
}

async function fetchExecutionStats() {
  try {
    const { supabase } = await import('@/lib/server/db');
    const [freeResult, premiumResult] = await Promise.all([
      supabase.from('script_execution_log').select('*', { count: 'exact', head: true }).eq('script_type', 'free'),
      supabase.from('script_execution_log').select('*', { count: 'exact', head: true }).eq('script_type', 'premium'),
    ]);
    const free = freeResult.count ?? 0;
    const premium = premiumResult.count ?? 0;
    return { free, premium, total: free + premium };
  } catch {
    return { free: 0, premium: 0, total: 0 };
  }
}

const FAQ = [
  { q: 'Is Seisen free to use?', a: 'Yes. Free scripts are open to everyone with no sign-up. Complete the quick key step and you are in. Premium removes the key system entirely.' },
  { q: 'What does Premium include?', a: 'Every script (free and premium), no key system, priority support and early access to new releases, as a 1-week, 1-month or lifetime key. Nothing renews automatically.' },
  { q: 'How does the key system work?', a: 'Complete the checkpoint on the Get Key page and you receive a key that lasts from 1 hour up to 48 hours. Premium members skip this completely.' },
  { q: 'What payment methods are accepted?', a: paymentMethodsText() + '. Your key is delivered automatically as soon as the payment is confirmed.' },
  { q: 'Is it safe to use Seisen scripts?', a: 'Every script is tested and verified before release. As with any third-party script, we recommend using an alt account.' },
];

const FEATURES = [
  { icon: ShieldCheck, title: 'Verified & safe', text: 'Every script is reviewed by the Seisen team before release. No untested or broken code ever ships.' },
  { icon: Zap, title: 'Instant access', text: 'Get a free key in seconds. One line loads the hub, with no installs and no sign-up.' },
  { icon: RefreshCw, title: 'Always updated', text: 'Scripts are patched as Roblox games change, so your loader keeps working after every update.' },
];

export default async function HomePage() {
  const [scripts, videos, discord, executions, recentGameNames, testimonials] = await Promise.all([
    fetchScripts(),
    fetchVideos(),
    fetchDiscordStats(),
    fetchExecutionStats(),
    fetchRecentlyUpdatedGameNames(),
    getRecentTestimonials().catch(() => []),
  ]);

  const freeCount    = scripts.filter(s => s.type === 'Free'    || s.displayType === 'Free & Premium').length;
  const premiumCount = scripts.filter(s => s.type === 'Premium' || s.displayType === 'Free & Premium').length;
  const workingCount = scripts.filter(s => s.status === 'Working').length;

  // Working scripts, recently-updated games first
  const working = scripts.filter(s => s.status === 'Working');
  const rank = (name: string) => {
    const sn = name.toLowerCase();
    for (let i = 0; i < recentGameNames.length; i++) {
      const gn = recentGameNames[i].toLowerCase();
      if (sn === gn || sn.includes(gn) || gn.includes(sn)) return i;
    }
    return Infinity;
  };
  const sorted = [...working].sort((a, b) => rank(a.name) - rank(b.name));
  const featured = sorted[0];
  const second = sorted[1];
  const grid = sorted.slice(0, 6);
  const icons = await fetchGameIcons(grid.map(s => s.universeId));
  const icon = (id?: string) => (id ? icons[id] : undefined);

  const members = discord.memberCount > 0 ? discord.memberCount.toLocaleString() + '+' : '2,000+';
  const stats: [string, string][] = [
    [String(scripts.length), 'Scripts in the hub'],
    [String(freeCount), 'Free scripts'],
    [executions.total > 0 ? executions.total.toLocaleString() : '—', 'Script executions'],
    [members, 'Discord members'],
  ];
  const pill = 'inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition';
  // PRIMARY (blue): the everyday buttons. ACCENT (peach): the one thing to click. SECONDARY (light blue): quiet buttons.
  const dark = pill + ' bg-primary-400 text-black hover:bg-primary-300';
  const light = pill + ' border border-line bg-surface text-ink hover:bg-white/[0.06]';

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' relative overflow-x-clip bg-page font-[family-name:var(--font-reiya-body)] text-[15px] text-ink [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)] [&_h3]:font-[family-name:var(--font-reiya-heading)]'}>

      {/* ── Hero: image card with search ─────────────────────── */}
      <section className="px-3 pt-3 md:px-5" data-testid="homepage-hero" aria-label="Seisen Script Hub">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-sunken">
          <Image
            src="/script-hub-hero.png"
            alt="A panoramic Roblox-style adventure combining Seisen Hub game heroes, pets, gardens, mines and floating worlds"
            fill priority fetchPriority="high" sizes="100vw" className="-z-20 object-cover object-[63%_center]"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-black/40" />

          <div className="px-5 pb-6 pt-56 md:px-10 md:pt-72">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-400 px-3 py-1 text-xs font-semibold text-black">{freeCount} free scripts</span>
              <span className="rounded-full bg-accent-400 px-3 py-1 text-xs font-semibold text-black">{premiumCount} premium</span>
              <span className="status status-success !bg-black/60 backdrop-blur">{workingCount} working now</span>
            </div>
            <div className="mt-4 grid items-end gap-6 md:grid-cols-[1.4fr_1fr]">
              <h1 className="text-4xl leading-[1.05] font-medium tracking-tight text-white md:text-6xl">
                Run better scripts,<br /> <em>one game at a time.</em>
              </h1>
              <p className="max-w-sm text-sm leading-relaxed text-white/80">
                Premium-grade Roblox scripts, verified by the Seisen team. Free access included, with no sign-up and no waiting.
              </p>
            </div>

            <form action="/scripts" method="get" className="mt-8 rounded-2xl border border-line bg-surface/95 p-4 text-ink shadow-xl backdrop-blur md:p-5">
              <p className="text-lg font-semibold">Find your script</p>
              <div className="mt-3 grid gap-3 md:grid-cols-[1.6fr_1fr_auto] md:items-end">
                <label className="block text-xs font-medium text-ink-muted">Game or script
                  <input name="q" type="text" maxLength={80} placeholder="e.g. Blox Fruits, Pet Simulator" className="mt-1.5 w-full rounded-xl bg-raised px-3.5 py-3 text-sm text-ink outline-none placeholder:text-ink-subtle focus:ring-2 focus:ring-primary-400" />
                </label>
                <label className="block text-xs font-medium text-ink-muted">Access
                  <select name="filter" defaultValue="all" className="mt-1.5 w-full rounded-xl bg-raised px-3.5 py-3 text-sm text-ink outline-none focus:ring-2 focus:ring-primary-400">
                    <option value="all">All scripts</option>
                    <option value="free">Free</option>
                    <option value="premium">Premium</option>
                  </select>
                </label>
                <button className={dark + ' justify-center rounded-xl py-3'}>Search scripts</button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                Quick filter:
                <Link href="/scripts?filter=free" className="rounded-full border border-line px-3 py-1 transition hover:bg-raised">Free</Link>
                <Link href="/scripts?filter=premium" className="rounded-full border border-line px-3 py-1 transition hover:bg-raised">Premium</Link>
                <Link href="/getkey" className="rounded-full border border-line px-3 py-1 transition hover:bg-raised">Get a key</Link>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* ── Intro bento ──────────────────────────────────────── */}
      <section className="px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="max-w-xl text-3xl leading-tight font-medium tracking-tight md:text-5xl">Your next script might already be here.</h2>
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">Every listing is tested, updated and ready to load. Free and premium, all in one hub.</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-[1.3fr_0.8fr_0.9fr]">
            <div className="relative min-h-[320px] overflow-hidden rounded-3xl bg-raised">
              <ThumbImage url={icon(featured?.universeId)} className="absolute inset-0 size-full" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                <div><p className="text-xs text-white/70">Just updated</p><p className="text-xl font-semibold">{featured?.name ?? 'Seisen Hub'}</p></div>
                <Link href={featured ? '/scripts?q=' + encodeURIComponent(featured.name) : '/scripts'} className="grid size-10 place-items-center rounded-full bg-primary-400 text-black" aria-label="Open script"><ArrowUpRight size={17} /></Link>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-3xl bg-surface p-8 text-center">
              <h3 className="text-2xl font-medium tracking-tight">Big wins happen in one line.</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">Copy the loader, paste it into your executor, and the hub does the rest. No installs, no setup.</p>
              <Link href="/getkey" className={light + ' mt-6'}>How it works</Link>
            </div>
            <div className="flex flex-col rounded-3xl bg-surface p-3">
              <div className="relative min-h-[170px] flex-1 overflow-hidden rounded-2xl bg-raised">
                <ThumbImage url={icon(second?.universeId)} className="absolute inset-0 size-full" />
              </div>
              <div className="px-3 pb-3 pt-4 text-center">
                <p className="text-sm text-ink-muted">Premium starts at <strong className="text-ink">€{PREMIUM_PLANS.weekly.price}</strong></p>
                <Link href="/premium" className={dark + ' mt-3'}>Explore Premium <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </div>
          </div>

          <dl className="mt-14 grid grid-cols-2 gap-y-8 md:grid-cols-4 md:divide-x md:divide-line">
            {stats.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse text-center">
                <dt className="mt-2 text-xs text-ink-subtle">{label}</dt>
                <dd className="text-4xl font-medium tracking-tight text-secondary-300 md:text-5xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Feature cards ────────────────────────────────────── */}
      <section className="bg-surface px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="mx-auto max-w-xl text-center text-3xl leading-tight font-medium tracking-tight md:text-4xl">Everything you need to run scripts with confidence</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <article key={title} className={'flex min-h-[300px] flex-col justify-between rounded-3xl p-6 ' + (i === 1 ? 'bg-gradient-to-b from-page to-raised ring-1 ring-line-strong' : 'bg-page ring-1 ring-line')}>
                <span className="grid size-11 place-items-center rounded-full bg-raised text-ink"><Icon size={18} aria-hidden="true" /></span>
                <div>
                  <h3 className="text-xl leading-snug font-medium tracking-tight">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">{text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Script grid ──────────────────────────────────────── */}
      <section id="scripts" className="px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="text-3xl font-medium tracking-tight md:text-4xl">Explore our top scripts</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">Freshly updated, verified and ready to load. {workingCount} of {scripts.length} scripts are working right now.</p>
            </div>
            <Link href="/scripts" className={dark}>See all scripts <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          <div className="mt-10 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {grid.map(script => (
              <Link key={script.id} href={'/scripts?q=' + encodeURIComponent(script.name)} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-raised">
                  <ThumbImage url={icon(script.universeId)} className="size-full transition duration-500 group-hover:scale-105" />
                  <span className={'absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold text-black ' + (script.type === 'Premium' ? 'bg-accent-400' : 'bg-accent-400')}>
                    {script.type === 'Premium' ? 'Premium' : script.displayType === 'Free & Premium' ? 'Free & Premium' : 'Free'}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-ink-subtle">
                  <span className="status status-success">Working</span>
                </div>
                <h3 className="mt-2 text-lg font-medium tracking-tight">{script.name}</h3>
                <p className="mt-1 text-sm text-ink-muted">Load with one line · key {script.type === 'Premium' ? 'not needed with Premium' : 'from the Get Key page'}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Videos ───────────────────────────────────────────── */}
      {videos.length > 0 && (
        <section className="bg-surface px-4 py-20 md:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2 className="text-3xl font-medium tracking-tight md:text-4xl">Scripts in action</h2>
                <p className="mt-3 text-sm text-ink-muted">Watch before you use, and see exactly what each script does.</p>
              </div>
              <a href="https://www.youtube.com/@SeisenHub" target="_blank" rel="noreferrer" className={light}>YouTube <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {videos.slice(0, 3).map(video => (
                <a key={video.id} href={video.url} target="_blank" rel="noreferrer" className="group block rounded-3xl bg-page p-3 ring-1 ring-line">
                  <div className="relative aspect-video overflow-hidden rounded-2xl bg-raised">
                    <Image src={video.thumbnail} alt="" fill sizes="(min-width: 1024px) 350px, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
                    <span className="absolute inset-0 grid place-items-center"><span className="grid size-12 place-items-center rounded-full bg-primary-400 text-black shadow-lg"><Play size={18} className="fill-neutral-950" aria-hidden="true" /></span></span>
                  </div>
                  <p className="line-clamp-2 px-2 pb-2 pt-4 text-sm font-medium">{video.title}</p>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Free vs Premium ──────────────────────────────────── */}
      <section id="premium" className="px-4 py-20 md:py-28">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-[1.1fr_1fr]">
          <div className="rounded-3xl bg-surface p-6 md:p-10">
            <h2 className="text-3xl font-medium tracking-tight md:text-4xl">Free or Premium</h2>
            <p className="mt-3 max-w-md text-sm text-ink-muted">Start free. Go Premium when you are tired of key systems.</p>
            <div className="mt-8 overflow-hidden rounded-2xl bg-page ring-1 ring-line">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-ink-muted"><tr><th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Feature</span></th><th scope="col" className="px-3 py-3 font-medium">Free</th><th scope="col" className="px-3 py-3 font-medium text-accent-300">Premium</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {[
                    ['Scripts', freeCount + ' free', premiumCount + ' premium'],
                    ['Key system', 'Checkpoint', 'None'],
                    ['Key lasts', '1h to 48h', 'Your whole plan'],
                    ['Ads', 'Yes', 'No'],
                  ].map(([label, free, premium]) => (
                    <tr key={label}><th scope="row" className="px-4 py-3 font-normal text-ink-subtle">{label}</th><td className="px-3 text-ink-muted">{free}</td><td className="px-3 font-medium">{premium}</td></tr>
                  ))}
                  <tr><th scope="row" className="px-4 py-3 font-normal text-ink-subtle">Priority support</th><td className="px-3 text-ink-subtle">-</td><td className="px-3"><Check size={16} className="text-success" aria-label="Included" /></td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-col rounded-3xl border border-line bg-surface p-6 md:p-10">
            <p className="flex items-center gap-2 text-sm font-semibold"><Crown size={15} className="text-accent-300" aria-hidden="true" /> Premium plans</p>
            <ul className="mt-5 divide-y divide-white/15">
              {PREMIUM_PLAN_ORDER.map(key => {
                const plan = PREMIUM_PLANS[key];
                return (
                  <li key={key} className="flex items-center justify-between gap-3 py-3.5 text-sm">
                    <span className="flex items-center gap-2">{plan.label}</span>
                    <strong className="text-lg font-medium">€{plan.price}</strong>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-white/70">One-time keys. Nothing renews. Pay with {paymentMethodsText()}.</p>
            <Link href="/premium" className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary-400 px-5 py-3 text-sm font-semibold text-black transition hover:bg-primary-300">
              See Premium plans <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────── */}
      <section aria-labelledby="home-faq" className="bg-surface px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="home-faq" className="max-w-sm text-3xl leading-tight font-medium tracking-tight md:text-5xl">Frequently asked questions</h2>
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">Quick answers about keys, payments and safety. More in the <Link href="/faq" className="underline underline-offset-4">full FAQ</Link>.</p>
          </div>
          <div className="mt-10 grid gap-3">
            {FAQ.map(({ q, a }, i) => (
              <details key={q} className="group rounded-2xl bg-page px-5 py-4 ring-1 ring-line" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="px-4 py-20 md:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-sm text-3xl leading-tight font-medium tracking-tight md:text-5xl">What our users say about us</h2>
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2.5">
                  {discord.members.slice(0, 4).map(m => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={m.id} src={m.avatar_url} alt={m.username} width={36} height={36} loading="lazy" className="size-9 rounded-full border-2 border-page object-cover" />
                  ))}
                </div>
                <p className="text-sm text-ink-muted"><strong className="text-ink">{members}</strong> members<br />on Discord</p>
              </div>
            </div>
            <div className="mt-10">
              <TestimonialSlider reviews={testimonials.slice(0, 8).map(t => ({ content: t.content, author: t.author, role: t.role, avatar: t.avatar }))} />
            </div>
          </div>
        </section>
      )}

      {/* ── Sponsored banner ─────────────────────────────────── */}
      <section className="px-4 py-10">
        <ResponsiveBannerAd label="Home sponsored banner" />
      </section>

      {/* ── Closing call to action ───────────────────────────── */}
      <section className="px-3 md:px-5">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-neutral-950 px-6 py-24 text-center md:py-32">
          <Image src="/script-hub-hero.png" alt="" fill sizes="100vw" className="-z-20 object-cover opacity-40" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/45" />
          <h2 className="mx-auto max-w-2xl text-4xl leading-tight font-medium tracking-tight text-white md:text-6xl">Ready to make every session <em>effortless?</em></h2>
          <p className="mx-auto mt-4 max-w-md text-sm text-white/75">Start free in under a minute, or unlock every script with Premium.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/getkey" className={pill + ' bg-primary-400 text-black hover:bg-primary-300'}><KeyRound size={15} aria-hidden="true" /> Get started</Link>
            <Link href="/premium" className={dark}><Crown size={15} aria-hidden="true" /> Go Premium</Link>
          </div>
        </div>
      </section>

      {/* ── Sign-off + legal ─────────────────────────────────── */}
      <section className="px-4 pb-10 pt-20">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-xl text-3xl leading-tight font-medium tracking-tight md:text-5xl">The Roblox script hub made for players.</p>
            <div className="text-sm text-ink-muted">
              <a href="mailto:support@seisen.store" className="block py-1 hover:text-ink">support@seisen.store</a>
              <a href="https://discord.gg/F4sAf6z8Ph" target="_blank" rel="noopener noreferrer" className="block py-1 hover:text-ink">discord.gg/F4sAf6z8Ph</a>
            </div>
          </div>
          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-ink-subtle">
            <p>© {new Date().getFullYear()} Seisen. All rights reserved.</p>
            <p className="flex flex-wrap gap-x-5 gap-y-1">
              <Link href="/terms" className="hover:text-ink">Terms of Service</Link>
              <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
              <Link href="/refund" className="hover:text-ink">Refund Policy</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
