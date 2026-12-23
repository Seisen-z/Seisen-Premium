'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { X } from 'lucide-react';
import { useAdsReady } from '@/lib/client/ads-ready';

const CHECKPOINT_AD_KEY = 'seisen_getkey_cp_ads';
const ADS_BEFORE_CHECKPOINT = 2;

// Public Adsterra ad unit configs for seisen.store (ID 6297371).
// Set NEXT_PUBLIC_GETKEY_ADS_DISABLED=1 to turn all /getkey ads off without code changes.
const ADS_DISABLED = process.env.NEXT_PUBLIC_GETKEY_ADS_DISABLED === '1';

const ADSTERRA_SMARTLINK =
  process.env.NEXT_PUBLIC_GETKEY_DIRECT_LINK?.trim() || 'https://arwf.org/4/b6b78c9569f2d1252a1f6992247c00b2';

const ADSTERRA_SOCIAL_BAR_SRC = 'https://bicea.org/14/0def71c407be0a247a2954a16d4de7c8';
const ADSTERRA_POPUNDER_SRC = 'https://afders.org/1/b5b8af1372fe1a9561535f3f5469d664';

function bannerSnippet(key: string, width: number, height: number) {
  return `<script>atOptions={'key':'${key}','format':'iframe','height':${height},'width':${width},'params':{}};</script><script data-cfasync="false" src="https://bicea.org/22/${key}"></script>`;
}

const BANNER_728X90 = bannerSnippet('6f34e5c3480da689f3fa8a5a2f1dc46d', 728, 90);
const BANNER_300X250 = bannerSnippet('dcaf8094629a4a3b11a254dfd23decc9', 300, 250);
const BANNER_320X50 = bannerSnippet('3c1c17e529b6f213b6395274612a71a6', 320, 50);

const firedButtons = new Set<string>();

/**
 * Opens the Smartlink / Direct Link in a new tab synchronously inside a click handler.
 * Each button (`key`) triggers its ad once per page visit / tab and resets on a new tab or refresh.
 */
export function triggerDirectLink(key = 'default'): void {
  if (ADS_DISABLED || !ADSTERRA_SMARTLINK) return;
  if (firedButtons.has(key)) return;
  firedButtons.add(key);
  window.open(ADSTERRA_SMARTLINK, '_blank', 'noopener,noreferrer');
}

/**
 * Per-checkpoint gate: opens 2 Smartlink ads on clicks 1 & 2, then resets and
 * returns `false` on click 3 so Linkvertise opens cleanly. Repeats for every checkpoint.
 */
export function triggerCheckpointAd(): boolean {
  if (ADS_DISABLED || !ADSTERRA_SMARTLINK) return false;
  try {
    const count = Number(localStorage.getItem(CHECKPOINT_AD_KEY) || '0');
    if (count < ADS_BEFORE_CHECKPOINT) {
      localStorage.setItem(CHECKPOINT_AD_KEY, String(count + 1));
      window.open(ADSTERRA_SMARTLINK, '_blank', 'noopener,noreferrer');
      return true;
    }
    localStorage.setItem(CHECKPOINT_AD_KEY, '0');
    return false;
  } catch {
    return false;
  }
}

/**
 * Renders Adsterra's Social Bar script strictly on /getkey.
 */
/**
 * Renders Adsterra's Social Bar script across the site (except /trackstat, which is banner-only).
 */
export function SocialBarAd() {
  const pathname = usePathname();
  const adsReady = useAdsReady();
  if (!adsReady || ADS_DISABLED || pathname?.startsWith('/trackstat')) return null;
  return (
    <Script
      id="adsterra-social-bar"
      strategy="lazyOnload"
      data-cfasync="false"
      src={ADSTERRA_SOCIAL_BAR_SRC}
    />
  );
}

/**
 * Loads Adsterra's Popunder script globally across the site (except /trackstat, which is banner-only).
 */
export function PopunderAd() {
  const pathname = usePathname();
  const adsReady = useAdsReady();
  if (!adsReady || ADS_DISABLED || pathname?.startsWith('/trackstat')) return null;
  return (
    <Script
      id="adsterra-popunder"
      strategy="lazyOnload"
      data-cfasync="false"
      src={ADSTERRA_POPUNDER_SRC}
    />
  );
}

/**
 * Renders an ad-network banner snippet inside a sandboxed iframe so it works
 * cleanly with React/Next.js and cannot alter the main page layout, cookies, or DOM.
 * It loads only when the slot is near the viewport, so a slot hidden at this screen size never loads.
 */
function AdFrame({ html, width, height, label }: { html: string; width: number; height: number; label: string }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const adsReady = useAdsReady();
  useEffect(() => {
    const slot = slotRef.current;
    if (!adsReady || !slot) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setNear(true); observer.disconnect(); }
    }, { rootMargin: '300px' });
    observer.observe(slot);
    return () => observer.disconnect();
  }, [adsReady]);
  if (!near) return <div ref={slotRef} style={{ width, height }} className="max-w-full" />;
  const doc = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;}</style></head><body>${html}</body></html>`;
  return (
    <iframe
      title={label}
      srcDoc={doc}
      width={width}
      height={height}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      scrolling="no"
      loading="lazy"
      className="block max-w-full border-0 bg-transparent"
      style={{ width, height }}
    />
  );
}

/**
 * Responsive inline banner slot blended into the page layout.
 * Uses 728x90 on desktop and 320x50 on mobile.
 */
export function ResponsiveBannerAd({ label = 'Sponsored banner' }: { label?: string }) {
  if (ADS_DISABLED) return null;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">Sponsored</span>
      <div className="hidden max-w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-surface/60 p-1.5 md:flex">
        <AdFrame html={BANNER_728X90} width={728} height={90} label={label} />
      </div>
      <div className="flex max-w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-surface/60 p-1.5 md:hidden">
        <AdFrame html={BANNER_320X50} width={320} height={50} label={`${label} (mobile)`} />
      </div>
    </div>
  );
}

/**
 * Dismissible floating 300x250 corner banner anchored at the top-right of the viewport.
 */
export function CornerBannerAd() {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);

  if (ADS_DISABLED || dismissed || pathname?.startsWith('/trackstat')) return null;

  const close = () => {
    setDismissed(true);
  };

  return (
    <aside
      aria-label="Sponsored"
      className="fixed bottom-4 right-4 z-40 hidden max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-surface/95 p-2 shadow-2xl backdrop-blur sm:block"
    >
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">Sponsored</span>
        <button
          type="button"
          onClick={close}
          aria-label="Close ad"
          className="grid size-5 place-items-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          <X size={12} aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-hidden rounded-lg">
        <AdFrame html={BANNER_300X250} width={300} height={250} label="Corner sponsored banner" />
      </div>
    </aside>
  );
}
