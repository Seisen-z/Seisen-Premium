'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Crown, Terminal } from 'lucide-react';
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import { triggerCheckpointAd, triggerDirectLink } from '@/components/GetKeyAds';
import { copyToClipboard } from '@/lib/utils';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

const LOADER = `loadstring(game:HttpGet("https://api.junkie-development.de/api/v1/luascripts/public/8ac2e97282ac0718aeeb3bb3856a2821d71dc9e57553690ab508ebdb0d1569da/download"))()`;
const KEYS_STORAGE = 'seisen_free_keys';
const KEYS_TTL_MS = 30 * 86_400_000; // 30 days
const TIERS = [
  { hours: 8, checkpoints: 2 },
  { hours: 12, checkpoints: 3 },
  { hours: 24, checkpoints: 5 },
];
const RESULTS: Record<string, string> = {
  fast: 'That was too quick. Finish the checkpoint, then you will be sent back.',
  used: 'That checkpoint was already counted.',
  invalid: 'The checkpoint could not be verified. Try it again.',
  error: 'Verification is unavailable right now. Try again shortly.',
  busy: 'Too many attempts. Try again later.',
};

const STEPS = [
  { title: 'Pick a key length', text: 'Longer keys need more checkpoints.' },
  { title: 'Finish the checkpoints', text: 'Each one opens in a new tab. Come back here after each.' },
  { title: 'Run the loader', text: 'Paste the loader below into your executor and enter the key.' },
];

const PREMIUM_PERKS = ['Every script unlocked', 'No key system', 'Ad-free · ready to use', 'Priority support', 'Early access'];

export default function GetKeyPage() {
  const [copied, setCopied] = useState(false);
  const [hours, setHours] = useState(24);
  const [session, setSession] = useState<{ hours: number; need: number; done: number; key?: string | null; extended?: boolean } | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyCopied, setKeyCopied] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ key: string; expiresAt?: string | null }[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [extendKey, setExtendKey] = useState<string | null>(null);
  const resetPendingRef = useRef(false);

  const handleCopy = async () => {
    triggerDirectLink('copy-loader');
    await copyToClipboard(LOADER);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Resumes after the user returns from a checkpoint (and refreshes when switching back to this tab).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('r');
    if (result) {
      if (RESULTS[result]) setMessage(RESULTS[result]);
      window.history.replaceState({}, '', window.location.pathname);
    }
    const refresh = () => {
      if (resetPendingRef.current) return;
      fetch('/api/getkey/status').then(r => r.json()).then(s => { if (s.active && !resetPendingRef.current) setSession(s); }).catch(() => {});
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Keys live in this browser for 30 days; each visit asks the server which of them still exist and when they run out.
  const syncSaved = async (add?: string) => {
    const now = Date.now();
    let rawList: unknown[] = [];
    try { rawList = JSON.parse(localStorage.getItem(KEYS_STORAGE) || '[]'); } catch {}
    if (!Array.isArray(rawList)) rawList = [];
    const entries: { key: string; savedAt: number }[] = rawList
      .map(item => {
        if (typeof item === 'string') return { key: item, savedAt: now };
        if (item && typeof item === 'object' && typeof (item as { key?: unknown }).key === 'string') {
          const savedAt = typeof (item as { savedAt?: unknown }).savedAt === 'number' ? (item as { savedAt: number }).savedAt : now;
          return { key: (item as { key: string }).key, savedAt };
        }
        return null;
      })
      .filter((e): e is { key: string; savedAt: number } => !!e && now - e.savedAt < KEYS_TTL_MS);
    if (add && !entries.some(e => e.key === add)) entries.unshift({ key: add, savedAt: now });
    const trimmed = entries.slice(0, 10);
    if (!trimmed.length) {
      localStorage.setItem(KEYS_STORAGE, '[]');
      setSaved([]);
      return;
    }
    const savedAtByKey = new Map(trimmed.map(e => [e.key, e.savedAt]));
    const keys = trimmed.map(e => e.key);
    const res = await fetch('/api/getkey/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }) }).then(r => r.ok ? r.json() : null).catch(() => null);
    const list: { key: string; expiresAt?: string | null }[] = res?.keys ?? keys.map(key => ({ key }));
    localStorage.setItem(KEYS_STORAGE, JSON.stringify(list.map(k => ({ key: k.key, savedAt: savedAtByKey.get(k.key) ?? now }))));
    setSaved(list);
  };

  useEffect(() => { syncSaved(); }, []);
  useEffect(() => { if (session?.key) syncSaved(session.key); }, [session?.key]);

  const post = async (path: string, body?: object) => {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  };

  const resetSession = (nextExtend: string | null = null) => {
    resetPendingRef.current = true;
    try { localStorage.setItem('seisen_getkey_cp_ads', '0'); } catch {}
    setSession(null);
    setExtendKey(nextExtend);
    setMessage('');
    fetch('/api/getkey/status', { method: 'DELETE' })
      .catch(() => {})
      .finally(() => { resetPendingRef.current = false; });
  };

  const startCheckpoint = async () => {
    if (triggerCheckpointAd()) return;
    resetPendingRef.current = false;
    setBusy(true);
    setMessage('');
    try {
      if (!session || session.done >= session.need) setSession(await post('/api/getkey/start', { hours, extendKey }));
      const { url } = await post('/api/getkey/next');
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      setMessage((e as Error).message);
    }
    setBusy(false);
  };

  const claimNow = async () => {
    triggerDirectLink('claim');
    setBusy(true);
    setMessage('');
    try {
      setSession(await post('/api/getkey/claim'));
    } catch (e) {
      setMessage((e as Error).message);
    }
    setBusy(false);
  };

  const copyKey = async (key: string) => {
    triggerDirectLink('copy');
    await copyToClipboard(key);
    setKeyCopied(key);
    setTimeout(() => setKeyCopied(null), 2000);
  };

  const timeLeft = (expiresAt?: string | null) => {
    if (!expiresAt) return '';
    const minutes = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 60000);
    if (minutes <= 0) return 'Expired';
    return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : `${minutes}m left`;
  };

  const inProgress = !!session && !session.key;
  const shownTier = inProgress ? session.hours : hours;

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
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/70">Lasts 8h – 24h</span>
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

                {session?.key ? (
                  <div className="mt-8 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{session.extended ? 'Key extended · same key' : 'Your key'}</p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <code className="break-all font-mono text-sm text-white">{session.key}</code>
                      <button type="button" onClick={() => copyKey(session.key!)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-400 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-primary-300">
                        {keyCopied === session.key ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                        {keyCopied === session.key ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <button type="button" onClick={() => { triggerDirectLink('another'); resetSession(null); }} className="mt-3 text-xs font-semibold text-white/60 underline-offset-2 transition hover:text-white hover:underline">Get another key</button>
                  </div>
                ) : (
                  <>
                    {extendKey && !inProgress && (
                      <div className="mt-8 flex items-center justify-between gap-3 rounded-xl border border-primary-400/40 bg-primary-400/10 px-4 py-3">
                        <p className="text-sm text-white/80">Adding time to <code className="font-mono">…{extendKey.slice(-6)}</code></p>
                        <button type="button" onClick={() => setExtendKey(null)} className="text-xs font-semibold text-white/60 transition hover:text-white">Cancel</button>
                      </div>
                    )}
                    <div className={(extendKey && !inProgress ? 'mt-3' : 'mt-8') + ' grid grid-cols-3 gap-2'} role="radiogroup" aria-label="Key length">
                      {TIERS.map(tier => (
                        <button
                          key={tier.hours}
                          type="button"
                          role="radio"
                          aria-checked={shownTier === tier.hours}
                          disabled={inProgress}
                          onClick={() => { triggerDirectLink('tier'); setHours(tier.hours); }}
                          className={'rounded-xl border px-3 py-3 text-left transition disabled:cursor-not-allowed ' +
                            (shownTier === tier.hours ? 'border-primary-400 bg-primary-400/10' : 'border-white/10 bg-white/[0.03] hover:border-white/30')}
                        >
                          <span className="block text-sm font-semibold">{tier.hours} hours</span>
                          <span className="block text-xs text-white/50">{tier.checkpoints} checkpoints</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={startCheckpoint}
                        disabled={busy}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-400 px-6 py-3 text-sm font-semibold text-black transition hover:bg-primary-300 disabled:opacity-60"
                      >
                        {inProgress ? `Checkpoint ${session.done + 1} of ${session.need}` : 'Start checkpoints'} <ArrowUpRight size={15} aria-hidden="true" />
                      </button>
                      {inProgress && session.done > 0 && (
                        <button
                          type="button"
                          onClick={claimNow}
                          disabled={busy}
                          className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/80 transition hover:border-white/35 disabled:opacity-60"
                        >
                          Claim {Math.round(session.hours * session.done / session.need * 10) / 10}h key now
                        </button>
                      )}
                      {inProgress && <span className="text-sm text-white/55">{session.done} of {session.need} done</span>}
                      {inProgress && (
                        <button
                          type="button"
                          onClick={() => resetSession(null)}
                          className="text-xs font-semibold text-white/45 underline-offset-2 transition hover:text-white hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </>
                )}
                {message && <p role="status" className="mt-3 text-sm text-amber-300">{message}</p>}

                {saved.length > 0 && !inProgress && (
                  <div className="mt-8 border-t border-white/10 pt-6">
                    <button
                      type="button"
                      onClick={() => setShowSaved(v => !v)}
                      aria-expanded={showSaved}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left transition hover:border-white/25"
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                        Your keys ({saved.length}) · saved for 30 days
                      </span>
                      <span className="text-xs font-semibold text-primary-300">
                        {showSaved ? 'Hide' : 'Show'}
                      </span>
                    </button>
                    {showSaved && (
                    <ul className="mt-3 grid gap-2">
                      {saved.map(item => (
                        <li key={item.key} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                          <div className="min-w-0">
                            <code className="block truncate font-mono text-xs text-white/85">{item.key}</code>
                            <span className="text-[11px] text-white/45">{timeLeft(item.expiresAt)}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button type="button" onClick={() => copyKey(item.key)} className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:border-white/35">
                              {keyCopied === item.key ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => { triggerDirectLink('extend'); resetSession(item.key); }}
                              className={'rounded-full px-3 py-1.5 text-xs font-semibold transition ' + (extendKey === item.key ? 'bg-primary-300 text-black' : 'bg-primary-400 text-black hover:bg-primary-300')}
                            >
                              Extend
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    )}
                  </div>
                )}
                <p className="mt-3 text-xs text-white/40">Each checkpoint opens in a new tab. Come back here after finishing it.</p>

                <div className="mt-8 flex items-center gap-4 border-t border-white/10 pt-6">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-white/40">Via</span>
                  <a href="https://linkvertise.com" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-white/45 transition hover:text-white/80">Linkvertise</a>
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
                    onClick={() => triggerDirectLink('see-plans')}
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
