'use client';

import { cryptoSwitchedOn } from '@/lib/premium-plans';
import { useState, useEffect, Suspense } from 'react';
import { Check, ShoppingCart, ArrowUpRight } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { CheckoutPanel } from '@/components/checkout/CheckoutPanel';
import PremiumSkeleton from '@/components/ui/PremiumSkeleton';
import CommunityVoices from '@/components/sections/CommunityVoices';
import PurchaseCounter from '@/components/ui/PurchaseCounter';
import { useCart } from '@/lib/client/cart';
import { isPremiumPlan, PREMIUM_PLANS, PREMIUM_PLAN_ORDER, planDiscount, robuxAvailable, type PremiumPlan } from '@/lib/premium-plans';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

// Flip NEXT_PUBLIC_CRYPTO_ENABLED=true in the environment to turn crypto checkout on.
const CRYPTO_ENABLED = cryptoSwitchedOn();

type Method = 'paypal' | 'robux' | 'crypto';

const FEATURES = [
  'All premium scripts',
  'No key system',
  'Ad-free · ready to use',
  'Priority support',
  'Early access to new releases',
  'Exclusive updates',
];

const faqs = [
  { question: 'How do I get premium?',  answer: 'Pick how long, choose how you want to pay, and your key is delivered as soon as the payment is confirmed.' },
  { question: 'Is this a subscription?', answer: 'No. Each purchase is a one-time key for the period you pick. Nothing renews automatically; buy a new key when it ends.' },
  { question: "What's included?",       answer: 'All premium scripts, no key system, priority support, early access to new features, and exclusive updates.' },
  { question: 'Can I pay with crypto?', answer: 'Crypto is coming back soon. Until then, pay with PayPal, or with Robux.' },
  { question: 'Refund Policy',          answer: 'All sales are final. We do not offer refunds, so please make sure you are certain before purchasing.' },
  { question: 'Need help?',             answer: 'Join our Discord server for support or open a ticket for payment assistance.' },
];

type StockMap = Record<string, Record<string, number>>;

const METHODS: { id: Method; label: string }[] = [
  { id: 'paypal', label: 'PayPal' },
  { id: 'robux',  label: 'Robux' },
  { id: 'crypto', label: 'Crypto' },
];

function PremiumContent() {
  const searchParams = useSearchParams();
  const [checkout, setCheckout] = useState<{ plan: PremiumPlan; method: Method } | null>(null);
  const { addItem, items } = useCart();
  const [plan, setPlan] = useState<PremiumPlan>('monthly');
  const [method, setMethod] = useState<Method>('paypal');
  const [methodStocks, setMethodStocks] = useState<StockMap>({});

  useEffect(() => {
    fetch('/api/premium-stock')
      .then(r => r.json())
      .then(d => { if (d.methodStocks) setMethodStocks(d.methodStocks); })
      .catch(() => {});
  }, []);

  const selected = PREMIUM_PLANS[plan];
  const robuxOk = robuxAvailable(plan);
  const methodDisabled = (m: Method) => (m === 'robux' && !robuxOk) || (m === 'crypto' && !CRYPTO_ENABLED);

  // Robux needs a Roblox item for the plan: fall back to PayPal when the picked duration has none.
  const activeMethod: Method = methodDisabled(method) ? 'paypal' : method;
  const stock = methodStocks[plan]?.[activeMethod === 'crypto' ? 'paypal' : activeMethod];
  const outOfStock = stock === 0;
  const inCart = items.find(i => i.tier === plan)?.quantity;
  // Prices follow the chosen payment method: euros for PayPal and crypto, Robux for Robux.
  const inRobux = activeMethod === 'robux';
  const money = (key: PremiumPlan) => inRobux ? `${PREMIUM_PLANS[key].robux.toLocaleString()} R$` : `€${PREMIUM_PLANS[key].price}`;
  const perMonth = (key: PremiumPlan) => inRobux
    ? `${Math.round(PREMIUM_PLANS[key].robux / PREMIUM_PLANS[key].months).toLocaleString()} R$ a month`
    : `€${(PREMIUM_PLANS[key].price / PREMIUM_PLANS[key].months).toFixed(2)} a month`;
  const buy = () => setCheckout({ plan, method: activeMethod });

  // Coming back from PayPal, Discord login or the crypto payment page: reopen the checkout for that plan.
  useEffect(() => {
    const returned = searchParams.get('token') || searchParams.get('crypto_order') || searchParams.get('discord_error')
      || searchParams.get('canceled') || searchParams.get('checkout');
    const returnedPlan = searchParams.get('plan');
    if (returned && isPremiumPlan(returnedPlan)) {
      setPlan(returnedPlan);
      setCheckout({ plan: returnedPlan, method: 'paypal' });
    }
  }, [searchParams]);

  // Modal: close on Escape and lock page scroll while open.
  useEffect(() => {
    if (!checkout) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setCheckout(null); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [checkout]);

  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' min-h-screen bg-page font-[family-name:var(--font-reiya-body)] text-[15px] text-white [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)] [&_h3]:font-[family-name:var(--font-reiya-heading)]'}>
      <div className="px-4 pt-14 pb-28 md:pl-24 md:pr-10">
        <div className="mx-auto max-w-5xl space-y-16">

          {/* ── Hero ── */}
          <section>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-300/80">Seisen Premium</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Stop wasting time <em>on key systems.</em></h1>
            <p className="mt-3 max-w-xl text-white/60">One key. Every script. Pick how long you need it, pay once, and nothing renews.</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/45">
              <span className="flex items-center gap-1.5">
                <span className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <svg key={i} className="size-3" viewBox="0 0 12 12" fill="#facc15"><path d="M6 0l1.5 4.5H12L8.25 7.25 9.75 12 6 9.25 2.25 12l1.5-4.75L0 4.5h4.5z" /></svg>
                  ))}
                </span>
                4.9 / 5 · 300+ members
              </span>
              <PurchaseCounter />
            </div>
          </section>

          {/* ── Plan picker ── */}
          <section aria-labelledby="premium-pick" className="rounded-2xl border border-white/10 bg-surface p-5 md:p-8">
            <div className="grid gap-10 md:grid-cols-[1fr_1.05fr]">

              {/* What you get */}
              <div>
                <h2 className="text-lg font-semibold">What you get</h2>
                <ul className="mt-5 grid gap-3.5">
                  {FEATURES.map(feature => (
                    <li key={feature} className="flex items-center gap-3 text-sm text-white/80">
                      <Check size={15} className="shrink-0 text-primary-300" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <p className="mt-8 text-xs leading-relaxed text-white/45">
                  Just want to try it? <a href="/getkey" className="underline underline-offset-4 hover:text-white">Get a free key</a> with ads and checkpoints.
                </p>
              </div>

              {/* Pick how long */}
              <div>
                <h2 id="premium-pick" className="text-lg font-semibold">Pick how long</h2>
                <div role="radiogroup" aria-labelledby="premium-pick" className="mt-5 grid grid-cols-2 gap-2.5">
                  {PREMIUM_PLAN_ORDER.map(key => {
                    const p = PREMIUM_PLANS[key];
                    const active = plan === key;
                    const off = planDiscount(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPlan(key)}
                        className={'relative rounded-xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 ' +
                          (active ? 'border-white/70 bg-white/[0.07]' : 'border-white/12 bg-white/[0.02] hover:border-white/35')}
                      >
                        {key === 'quarterly' && (
                          <span className="absolute -top-2.5 right-3 rounded-full bg-accent-400 px-2 py-0.5 text-[10px] font-bold text-black">Best value</span>
                        )}
                        <span className="flex items-center justify-between text-xs text-white/70">
                          {p.label}
                          {off > 0 && <span className="font-semibold text-emerald-400">-{off}%</span>}
                        </span>
                        <span className="mt-1 block text-xl font-bold">{money(key)}</span>
                        <span className="block text-xs text-white/45">{perMonth(key)}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-5 text-sm" aria-live="polite">
                  <strong>{money(plan)} for {selected.label}.</strong>{' '}
                  <span className="text-white/55">Nothing renews.</span>
                </p>

                <button
                  type="button"
                  onClick={buy}
                  disabled={outOfStock}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary-400 px-5 py-3.5 text-sm font-semibold text-black transition hover:bg-primary-300 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {outOfStock ? 'Out of stock' : <>Buy {selected.label} key · {money(plan)} <ArrowUpRight size={15} aria-hidden="true" /></>}
                </button>

                <p className="mt-5 text-xs text-white/50">Pay with</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {METHODS.map(m => {
                    const disabled = methodDisabled(m.id);
                    const active = activeMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={disabled}
                        aria-pressed={active}
                        onClick={() => setMethod(m.id)}
                        title={disabled ? (m.id === 'robux' ? 'Robux is temporarily unavailable' : 'Crypto is temporarily unavailable') : undefined}
                        className={'rounded-lg border px-2 py-2.5 text-center text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ' +
                          (active ? 'border-white/70 bg-white/[0.07] text-white' : 'border-white/12 bg-white/[0.02] text-white/70 hover:border-white/35')}
                      >
                        {m.label}
                        {disabled && <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-wide text-white/50">{'Unavailable'}</span>}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => addItem(plan, selected.label, selected.price)}
                  disabled={outOfStock || (inCart !== undefined && inCart >= 5)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs text-white/55 underline-offset-4 transition hover:text-white hover:underline disabled:opacity-40"
                >
                  {inCart ? <><Check size={13} /> In cart ({inCart}) · add another</> : <><ShoppingCart size={13} /> Add to cart</>}
                </button>

                <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-relaxed text-white/45">
                  One-time key. No subscription and no automatic renewal. {inRobux ? 'Robux prices have no VAT.' : 'Euro prices are before VAT; the final price is shown at checkout.'}
                </p>
              </div>
            </div>
          </section>

          {/* ── FAQ ── */}
          <section aria-labelledby="premium-faq">
            <h2 id="premium-faq" className="text-2xl font-semibold tracking-tight">Questions about keys</h2>
            <div className="mt-6 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {faqs.map(faq => (
                <details key={faq.question} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white/90 [&::-webkit-details-marker]:hidden">
                    {faq.question}
                    <span className="text-white/40 transition group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-white/60">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <CommunityVoices />
        </div>
      </div>

      {checkout && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget) setCheckout(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Complete your purchase"
            className="relative max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-page p-3 pt-10 text-[13px] [&_.mb-3]:mb-2! [&_.p-3]:p-2.5! [&_.p-4]:p-3! [&_.p-5]:p-3.5!">
            <button type="button" onClick={() => setCheckout(null)} aria-label="Close checkout"
              className="absolute right-3 top-3 rounded-full p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white">
              <X size={18} />
            </button>
            <CheckoutPanel plan={checkout.plan} method={checkout.method} basePath="/premium" embedded onClose={() => setCheckout(null)} />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function PremiumPage() {
  return (
    <Suspense fallback={<PremiumSkeleton />}>
      <PremiumContent />
    </Suspense>
  );
}
