'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, Copy, Check, Crown, Code, X, ChevronRight, ArrowRight } from 'lucide-react';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';
import { ResponsiveBannerAd } from '@/components/GetKeyAds';
import { copyToClipboard } from '@/lib/utils';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';

interface Script {
  id: string;
  name: string;
  scriptUrl: string;
  status: 'Working' | 'Discontinued';
  type: string;
  universeId?: string;
  displayType?: string;
  additionalUrls?: { url: string; type: string }[];
  description?: string;
  features?: string[];
}

interface ScriptsClientProps {
  initialScripts: Script[];
  initialThumbnails: Record<string, string>;
  lastUpdated?: string | null;
}

const LOADER = `loadstring(game:HttpGet("https://api.junkie-development.de/api/v1/luascripts/public/8ac2e97282ac0718aeeb3bb3856a2821d71dc9e57553690ab508ebdb0d1569da/download"))()`;

function timeAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function ScriptsClient({ initialScripts, initialThumbnails, lastUpdated }: ScriptsClientProps) {
  const [searchQuery, setSearchQuery]   = useState('');
  const [filter, setFilter]             = useState<'all' | 'free' | 'premium'>('all');
  const [copiedId, setCopiedId]         = useState<string | null>(null);
  const [thumbnails, setThumbnails]     = useState<Record<string, string>>(initialThumbnails);
  const [selected, setSelected]         = useState<Script | null>(null);
  const panelRef                        = useRef<HTMLDivElement>(null);
  const [mounted, setMounted]           = useState(false);
  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const urlFilter = params.get('filter');
    setSearchQuery((params.get('q') ?? '').slice(0, 80));
    if (urlFilter === 'free' || urlFilter === 'premium') setFilter(urlFilter);
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Fetch any thumbnails the server could not resolve
  useEffect(() => {
    const ids = initialScripts.map(s => s.universeId).filter(id => id && !initialThumbnails[id]) as string[];
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
    chunks.forEach(async chunk => {
      try {
        const res  = await fetch(`/api/proxy/thumbnails?universeIds=${chunk.join(',')}`);
        const data = await res.json();
        if (data.data) {
          setThumbnails(prev => {
            const next = { ...prev };
            data.data.forEach((item: any) => { next[item.targetId] = item.imageUrl; });
            return next;
          });
        }
      } catch { /* silent */ }
    });
  }, [initialScripts, initialThumbnails]);

  // Close panel on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const card = (e.target as Element).closest('[data-script-card]');
        if (!card) setSelected(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close panel on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const handleCopy = async (e: React.MouseEvent, script: Script) => {
    e.stopPropagation();
    const ok = await copyToClipboard(LOADER);
    if (ok) {
      setCopiedId(script.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const filtered = initialScripts.filter(s => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      s.name.toLowerCase().includes(q) ||
      (s.description?.toLowerCase().includes(q) ?? false);
    const matchFilter =
      filter === 'all' ||
      (filter === 'free'    && (s.type === 'Free'    || s.displayType === 'Free & Premium')) ||
      (filter === 'premium' && (s.type === 'Premium' || s.displayType === 'Free & Premium'));
    return matchSearch && matchFilter;
  });

  const counts = {
    all:     initialScripts.length,
    free:    initialScripts.filter(s => s.type === 'Free'    || s.displayType === 'Free & Premium').length,
    premium: initialScripts.filter(s => s.type === 'Premium' || s.displayType === 'Free & Premium').length,
  };

  const isPremiumOnly = (s: Script) => s.type === 'Premium' && s.displayType !== 'Free & Premium';

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' flex flex-col bg-page font-[family-name:var(--font-reiya-body)] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)]'} style={{ height: 'calc(100vh - 3.5rem)' }}>

      {/* ── Premium upgrade banner ── */}
      {counts.premium > 0 && filter !== 'premium' && (
        <div className="shrink-0 px-6 md:pl-24 md:pr-14 lg:pl-28 lg:pr-20 py-2.5 flex items-center justify-between gap-4" style={{ backgroundColor: 'rgba(45,212,191,0.05)', borderBottom: '1px solid rgba(45,212,191,0.12)' }}>
          <p className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
            <span style={{ color: '#a9b0f2', fontWeight: 600 }}>{counts.premium} premium scripts</span> are locked — upgrade to access everything with no key system.
          </p>
          <Link href="/premium" className="shrink-0 flex items-center gap-1.5 rounded-full bg-primary-400 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-black transition hover:bg-primary-300">
            Go Premium <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* ── Top bar — never scrolls ── */}
      <div className="shrink-0 px-6 md:pl-24 md:pr-14 lg:pl-28 lg:pr-20 py-3 z-[500]" style={{ backgroundColor: 'var(--role-page)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="shrink-0 pr-2">
            <h1 className="text-lg font-semibold tracking-tight leading-none">Scripts</h1>
            <p className="mt-1 text-[11px] text-white/45">{counts.all} scripts · tested before release</p>
          </div>

          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search scripts…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-9 py-2.5 rounded-full text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/30 transition-colors"
              style={{ backgroundColor: 'var(--role-surface)', border: '1px solid rgba(255,255,255,0.1)' }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md transition-colors hover:bg-white/10"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Filter pills */}
            <div className="flex items-center gap-1 p-1 rounded-full" style={{ backgroundColor: 'var(--role-surface)', border: '1px solid rgba(255,255,255,0.1)' }}>
              {(['all', 'free', 'premium'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className="relative px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors duration-150"
                  style={{ color: filter === f ? '#000' : 'rgba(255,255,255,0.6)' }}
                >
                  {filter === f && (
                    <motion.span
                      layoutId="scripts-filter-pill"
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: 'var(--primary-400)' }}
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{f} <span className="ml-1 opacity-80">{counts[f]}</span></span>
                </button>
              ))}
            </div>

            {/* Last updated */}
            {mounted && lastUpdated && (
              <span className="text-xs hidden sm:block" style={{ color: 'var(--text-muted)' }}>
                Updated {timeAgo(lastUpdated)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Grid — only this part scrolls ── */}
      <div className="flex-1 overflow-y-auto px-6 md:pl-24 md:pr-14 lg:pl-28 lg:pr-20 py-6">
        <div>
          {filtered.length > 0 ? (
            <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((script, i) => {
                const thumb       = script.universeId ? thumbnails[script.universeId] : null;
                const thumbLoading = !!script.universeId && !thumb;
                const isSelected  = selected?.id === script.id;
                const discontinued = script.status === 'Discontinued';
                const premium     = isPremiumOnly(script);

                return (
                  <motion.div
                    key={script.id}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    data-script-card
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${script.name}`}
                    onClick={() => setSelected(isSelected ? null : script)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(isSelected ? null : script);
                      }
                    }}
                    className="group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
                    style={{
                      aspectRatio: '3/4',
                      backgroundColor: 'var(--role-surface)',
                      border: isSelected
                        ? '1px solid rgba(255,255,255,0.6)'
                        : discontinued
                        ? '1px solid rgba(239,68,68,0.3)'
                          : '1px solid rgba(255,255,255,0.1)',
                      opacity: selected && !isSelected ? 0.45 : 1,
                      transform: isSelected ? 'scale(1.02)' : undefined,
                    }}
                  >
                    {/* Thumbnail */}
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={script.name}
                        fill
                        loading={i < 4 ? 'eager' : 'lazy'}
                        fetchPriority={i < 4 ? 'high' : 'auto'}
                        sizes="(min-width: 1280px) 17vw, (min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Code className="w-8 h-8" style={{ color: 'rgba(255,255,255,0.1)' }} />
                        </div>
                        {thumbLoading && (
                          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />
                        )}
                      </div>
                    )}

                    {/* Gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                    {/* Top badges */}
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between z-10">
                      {discontinued && (
                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-red-500/20 text-red-400">
                          Dead
                        </span>
                      )}
                      {premium && !discontinued && (
                        <span className="ml-auto flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md" style={{ backgroundColor: 'rgba(100,113,224,0.2)', color: '#6471e0' }}>
                          <Crown className="w-2.5 h-2.5" /> Pro
                        </span>
                      )}
                      {!discontinued && !premium && <span />}
                    </div>

                    {/* Bottom info */}
                    <div className="absolute bottom-0 left-0 right-0 p-3 z-10">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: discontinued ? '#ef4444' : '#5eead4' }}
                        />
                        <span className="text-xs font-semibold text-white leading-tight truncate">{script.name}</span>
                      </div>
                    </div>

                    {/* Hover quick-copy */}
                    {!discontinued && (
                      <button
                        onClick={e => handleCopy(e, script)}
                        className="absolute bottom-3 right-3 z-20 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-150"
                        style={{ backgroundColor: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.15)', color: 'white' }}
                        title="Copy script"
                      >
                        {copiedId === script.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                    )}
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>
            <div className="mt-10 pb-6">
              <ResponsiveBannerAd label="Scripts sponsored banner" />
            </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-32 gap-4">
              <Search className="w-8 h-8" style={{ color: 'rgba(255,255,255,0.1)' }} />
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {searchQuery ? `No scripts match "${searchQuery}"` : 'No scripts found'}
              </p>
              {(searchQuery || filter !== 'all') && (
                <button
                  onClick={() => { setSearchQuery(''); setFilter('all'); }}
                  className="text-xs font-medium text-primary-300 hover:underline"
                >
                  Clear search & filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Detail Panel (right slide-in) — portalled to body to escape stacking context ── */}
      {mounted && createPortal(<AnimatePresence>
        {selected && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[2900]"
              style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
              onClick={() => setSelected(null)}
            />

            {/* Panel */}
            <motion.div
              ref={panelRef}
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 h-screen z-[3000] w-full max-w-sm flex flex-col overflow-hidden"
              style={{ backgroundColor: 'var(--role-surface)', borderLeft: '1px solid rgba(255,255,255,0.1)' }}
            >
              {/* Thumbnail */}
              <div className="relative w-full aspect-video shrink-0">
                {selected.universeId && thumbnails[selected.universeId] ? (
                  <Image
                    src={thumbnails[selected.universeId]}
                    alt={selected.name}
                    fill
                    sizes="384px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}>
                    <Code className="w-12 h-12" style={{ color: 'rgba(255,255,255,0.1)' }} />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
                {/* Close button — top of panel, no nav conflict */}
                <button
                  onClick={() => setSelected(null)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg transition-colors z-10"
                  style={{ backgroundColor: 'rgba(0,0,0,0.55)', color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Content */}
              <div className="p-5 overflow-y-auto flex-1">
                {/* Name + badges */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <h2 className="font-bold text-white text-xl leading-tight">{selected.name}</h2>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                      style={selected.status === 'Discontinued'
                        ? { backgroundColor: 'rgba(239,68,68,0.15)', color: '#f87171' }
                        : { backgroundColor: 'rgba(100,113,224,0.14)', color: '#a9b0f2' }
                      }
                    >
                      {selected.status}
                    </span>
                    <span
                      className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: 'rgba(100,113,224,0.14)', color: '#a9b0f2' }}
                    >
                      {selected.displayType || selected.type}
                    </span>
                  </div>
                </div>

                {/* Description */}
                <p className="text-sm leading-relaxed mb-5" style={{ color: 'var(--text-muted)' }}>
                  {selected.description || 'Verified and tested by the Seisen team before release.'}
                </p>

                {/* Features */}
                {selected.features && selected.features.length > 0 && (
                  <div className="mb-5">
                    <p className="text-[10px] font-mono uppercase tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>Features</p>
                    <ul className="space-y-2">
                      {selected.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'rgba(255,255,255,0.5)' }} />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Action */}
                {selected.status !== 'Discontinued' ? (
                  isPremiumOnly(selected) ? (
                    <Link href="/premium" className="flex w-full items-center justify-center gap-2 rounded-full bg-primary-400 px-5 py-3 text-sm font-semibold text-black transition hover:bg-primary-300">
                      <Crown className="w-4 h-4" /> Get Premium Access
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={'flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition ' + (copiedId === selected.id ? 'bg-primary-300 text-black' : 'bg-primary-400 text-black hover:bg-primary-300')}
                      onClick={e => handleCopy(e, selected)}
                    >
                      {copiedId === selected.id
                        ? <><Check className="w-4 h-4" /> Copied!</>
                        : <><Copy className="w-4 h-4" /> Copy Loader Script</>
                      }
                    </button>
                  )
                ) : (
                  <div
                    className="w-full py-3 rounded-lg text-center text-sm"
                    style={{ backgroundColor: 'rgba(239,68,68,0.08)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}
                  >
                    This script has been discontinued
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
}
