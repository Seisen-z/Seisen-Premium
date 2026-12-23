'use client';

import { useEffect, useState } from 'react';
import { useAdsReady } from '@/lib/client/ads-ready';
import { RefreshCw, ShieldAlert } from 'lucide-react';

const PROBE_URL = 'https://bicea.org/14/0def71c407be0a247a2954a16d4de7c8';

/**
 * Site-wide adblocker gate.
 * Uses two lightweight signals:
 *  1. A cosmetic bait element with common ad classes.
 *  2. A no-cors network probe to the ad script host.
 *
 * Note: real key-bypass security still lives server-side (Linkvertise hash check + Supabase).
 */
export default function AdBlockGate() {
  const [blocked, setBlocked] = useState(false);
  const adsReady = useAdsReady();

  useEffect(() => {
    if (!adsReady) return; // the probe downloads ad code, so it waits with the ads
    let cancelled = false;

    const check = async () => {
      // 1. Cosmetic filter check (DOM bait)
      const bait = document.createElement('div');
      bait.className = 'adsbox ad-banner pub_300x250 pub_728x90 text-ad';
      bait.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;pointer-events:none;';
      document.body.appendChild(bait);
      const baitBlocked =
        bait.offsetHeight === 0 ||
        (bait.offsetParent === null && getComputedStyle(bait).display === 'none') ||
        getComputedStyle(bait).visibility === 'hidden';
      bait.remove();

      // 2. Network / DNS blocker check
      let networkBlocked = false;
      try {
        await fetch(PROBE_URL, { method: 'GET', mode: 'no-cors', cache: 'no-store' });
      } catch {
        networkBlocked = true;
      }

      if (!cancelled && (baitBlocked || networkBlocked)) {
        setBlocked(true);
      }
    };

    const timer = setTimeout(check, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [adsReady]);

  if (!blocked) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adblock-gate-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 px-4 backdrop-blur-md"
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#121315] p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
          <ShieldAlert size={20} aria-hidden="true" />
        </div>
        <h2 id="adblock-gate-title" className="mt-5 text-lg font-semibold tracking-tight text-white">
          Adblocker detected
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-white/60">
          Please disable your adblocker or Brave Shields for{' '}
          <span className="font-medium text-white/90">seisen.store</span> to continue using the site.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary-400 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-primary-300"
        >
          <RefreshCw size={14} aria-hidden="true" />
          I disabled it — Refresh
        </button>
      </div>
    </div>
  );
}
