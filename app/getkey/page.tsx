'use client';

import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, Copy, Crown, Terminal } from 'lucide-react';
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import { copyToClipboard } from '@/lib/utils';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

const LOADER = `loadstring(game:HttpGet("https://api.junkie-development.de/api/v1/luascripts/public/8ac2e97282ac0718aeeb3bb3856a2821d71dc9e57553690ab508ebdb0d1569da/download"))()`;
// Direct key page - skips the LootLabs interstitial.
const KEY_URL = 'https://jnkie.com/get-key/seisenhub';

const STEPS = [
  { title: 'Open verification', text: 'Opens in a new tab and takes under a minute.' },
  { title: 'Copy your key', text: 'Finish the checkpoint, then copy the key it gives you.' },
  { title: 'Run the loader', text: 'Paste the loader below into your executor and enter the key.' },
];

const PREMIUM_PERKS = ['Every script unlocked', 'No key system', 'Ad-free · ready to use', 'Priority support', 'Early access'];

export default function GetKeyPage() {
  const [copied, setCopied] = useState(false);
  const [keyComplete, setKeyComplete] = useState(false);

  const handleCopy = async () => {
    await copyToClipboard(LOADER);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' min-h-screen bg-page font-[family-name:var(--font-reiya-body)] text-[15px] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)] [&_h3]:font-[family-name:var(--font-reiya-heading)]'}>
      <div className="px-4 pt-14 pb-28 md:pl-24 md:pr-10">
        <div className="mx-auto max-w-5xl space-y-14">

          {/* ── Hero ── */}
          <Reveal>
            <section>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Get Key</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Get your key in under a minute.</h1>
              <p className="mt-3 max-w-xl text-white/60">Free keys expire and need a quick checkpoint. Premium removes the key system completely.</p>
            </section>
          </Reveal>

          {/* ── Free key + Premium ── */}
          <Reveal delay={0.06}>
            <section className="grid gap-4 md:grid-cols-[1.4fr_1fr]">

              {/* Free */}
              <div className="rounded-2xl border border-white/10 bg-surface p-6 md:p-8">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Free key</h2>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/70">Lasts 1h – 48h</span>
                </div>
                <p className="mt-2 text-sm text-white/55">Renew it whenever it runs out.</p>

                <ol className="mt-7 grid gap-5">
                  {STEPS.map((step, i) => (
                    <li key={step.title} className="flex gap-4">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/15 text-xs font-semibold text-ink">{i + 1}</span>
                      <div>
                        <p className="text-sm font-semibold">{step.title}</p>
                        <p className="mt-0.5 text-sm text-white/55">{step.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href={KEY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-400 px-6 py-3 text-sm font-semibold text-black transition hover:bg-primary-300"
                  >
                    Get free key <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setKeyComplete(true)}
                    className={'inline-flex items-center gap-2 rounded-full border px-4 py-3 text-sm font-semibold transition ' +
                      (keyComplete ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-white/15 bg-white/[0.03] text-white/75 hover:border-white/35')}
                  >
                    <CheckCircle2 size={15} aria-hidden="true" />
                    {keyComplete ? 'Key received · run the loader below' : 'I got my key'}
                  </button>
                </div>
                <p className="mt-3 text-xs text-white/40">Opens in a new tab. Come back here once you have your key.</p>

                <div className="mt-8 flex items-center gap-4 border-t border-white/10 pt-6">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-white/40">Via</span>
                  <a href="https://work.ink" target="_blank" rel="noopener noreferrer" className="opacity-45 transition hover:opacity-80">
                    <img src="/images/partners/workink.webp" alt="Work.ink" className="h-4 w-auto" />
                  </a>
                  <a href="https://lockr.so" target="_blank" rel="noopener noreferrer" className="opacity-45 transition hover:opacity-80">
                    <img src="/images/partners/lockr.webp" alt="Lockr.so" className="h-3.5 w-auto" />
                  </a>
                </div>
              </div>

              {/* Premium */}
              <div className="relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-6 md:p-8">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_60%_at_100%_0%,rgba(45,212,191,0.14),transparent_70%)]" />
                <div className="relative flex flex-1 flex-col">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-400/15 px-2.5 py-1 text-[11px] font-semibold text-accent-300">
                    <Crown size={12} aria-hidden="true" /> Premium
                  </span>
                  <h2 className="mt-4 text-lg font-semibold">No key. Ever.</h2>
                  <p className="mt-2 text-sm text-white/55">Instant access to every script. No waiting, no checkpoints.</p>

                  <ul className="mt-6 grid flex-1 content-start gap-3">
                    {PREMIUM_PERKS.map(perk => (
                      <li key={perk} className="flex items-center gap-3 text-sm text-white/80">
                        <Check size={15} className="shrink-0 text-success" aria-hidden="true" />
                        {perk}
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/premium"
                    className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-primary-400 px-5 py-3 text-sm font-semibold text-black transition hover:bg-primary-300"
                  >
                    See plans <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          </Reveal>

          {/* ── Script loader ── */}
          <Reveal delay={0.1}>
            <section aria-labelledby="getkey-loader">
              <div className="flex items-center gap-2.5">
                <Terminal size={15} className="text-ink-muted" aria-hidden="true" />
                <h2 id="getkey-loader" className="text-lg font-semibold">Script loader</h2>
                <span className="text-sm text-white/40">paste into your executor</span>
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-surface">
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="size-2 rounded-full bg-red-400/50" />
                    <span className="size-2 rounded-full bg-yellow-400/50" />
                    <span className="size-2 rounded-full bg-ink-subtle" />
                  </div>
                  <span className="font-mono text-[11px] text-white/40">loader.lua</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ' +
                      (copied ? 'bg-primary-300 text-black' : 'bg-primary-400 text-black hover:bg-primary-300')}
                  >
                    {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="px-5 py-4">
                  <code className="break-all font-mono text-xs leading-relaxed text-ink">{LOADER}</code>
                </div>
              </div>

              <p className="mt-4 text-sm text-white/45">Key not working? Renew it through the free-key link, then run the loader again.</p>
            </section>
          </Reveal>

        </div>
      </div>
    </div>
  );
}
