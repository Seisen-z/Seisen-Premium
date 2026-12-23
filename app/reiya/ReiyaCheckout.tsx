'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import CryptoCoins from '@/components/checkout/CryptoCoins';
import { REIYA_PLANS, REIYA_PREPAID_TERM_DAYS, REIYA_PURCHASE_ID, REIYA_TERMS_VERSION, isReiyaPlan, type ReiyaPayMethod, type ReiyaPlan } from '@/lib/reiya-purchase';

const plans = ['pro', 'business'] as const;
const FEATURES: Record<ReiyaPlan, string[]> = {
  pro: ['Up to 50 saved Roblox accounts', 'Account Generator: 2 accounts every day', 'Everything in Free'],
  business: ['Unlimited saved Roblox accounts', 'Account Generator: 5 accounts every 5 hours', 'Encrypted cloud backup', 'Restore on another PC'],
};
const primaryButton = 'inline-flex items-center justify-center rounded-full bg-white px-5 py-3 font-semibold text-black hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-45';

async function request<T>(path: string, body: object): Promise<T> {
  const response = await fetch('/api/reiya/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'The request could not be completed.');
  return data as T;
}

interface Props {
  checkoutEnabled: boolean;
  sandbox: boolean;
  /** Robux and crypto purchases (one-time, no renewal) are available. */
  prepaidEnabled: boolean;
  cryptoEnabled: boolean;
  /** Robux price and Roblox item link per plan; null until configured. */
  robux: Record<ReiyaPlan, { price: number; url: string } | null>;
}

export default function ReiyaCheckout({ checkoutEnabled, sandbox, prepaidEnabled, cryptoEnabled, robux }: Props) {
  const [plan, setPlan] = useState<ReiyaPlan>('business');
  const [purchaseId, setPurchaseId] = useState<string>();
  const [cancelled, setCancelled] = useState(false);
  // Read the URL here, not on the server, so the page itself can be prebuilt and cached.
  // ?plan= comes from the desktop app's Get Pro / Get Business button, the others from PayPal.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const purchase = params.get('purchase');
    const linkedPlan = params.get('plan');
    if (purchase && REIYA_PURCHASE_ID.test(purchase)) setPurchaseId(purchase);
    if (isReiyaPlan(linkedPlan)) setPlan(linkedPlan);
    setCancelled(params.get('cancelled') === '1');
  }, []);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState<'checkout' | 'receipt' | null>(null);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{ key: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const selected = REIYA_PLANS[plan];
  const [method, setMethod] = useState<ReiyaPayMethod>('paypal');
  const [username, setUsername] = useState('');
  // The one check before paying: a client account (email verified with the Resend code). That email is used for the order.
  const [account, setAccount] = useState<{ loaded: boolean; verified: boolean; email: string | null }>({ loaded: false, verified: false, email: null });
  useEffect(() => {
    fetch('/api/auth/checkout-status', { cache: 'no-store' })
      .then(r => r.json())
      .then(s => setAccount({ loaded: true, verified: Boolean(s?.emailVerified), email: typeof s?.email === 'string' ? s.email : null }))
      .catch(() => setAccount({ loaded: true, verified: false, email: null }));
  }, []);
  const needsAccount = account.loaded && !account.verified;
  const [robuxStarted, setRobuxStarted] = useState(false);
  const [robuxMessage, setRobuxMessage] = useState('');
  const [robuxState, setRobuxState] = useState('');
  const robuxOption = robux[plan];
  const methods: { id: ReiyaPayMethod; label: string; available: boolean; note?: string }[] = [
    { id: 'paypal', label: 'PayPal', available: checkoutEnabled },
    { id: 'robux', label: 'Robux', available: prepaidEnabled && robuxOption !== null, note: prepaidEnabled ? 'Not set up' : undefined },
    { id: 'crypto', label: 'Crypto', available: cryptoEnabled, note: 'Unavailable' },
  ];
  const activeMethod: ReiyaPayMethod = methods.find(m => m.id === method)?.available ? method : 'paypal';
  const prepaid = activeMethod !== 'paypal';
  const consentBody = { plan, accepted, termsVersion: REIYA_TERMS_VERSION };

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkoutEnabled || !accepted || busy) return;
    setBusy('checkout');
    setError('');
    try {
      const result = await request<{ approvalUrl: string }>('checkout', { plan, accepted, termsVersion: REIYA_TERMS_VERSION });
      window.location.assign(result.approvalUrl);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not start checkout.');
      setBusy(null);
    }
  }

  async function payWithCrypto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted || busy) return;
    setBusy('checkout');
    setError('');
    try {
      const result = await request<{ invoiceUrl: string }>('crypto', consentBody);
      window.location.assign(result.invoiceUrl);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not start crypto checkout.');
      setBusy(null);
    }
  }

  async function robuxStep(action: 'start' | 'check' | 'claim') {
    if (busy) return;
    setBusy('checkout');
    setError('');
    try {
      const result = await request<{ state?: string; message?: string; key?: string; emailed?: boolean }>('robux', {
        ...consentBody, action, username: username.trim(),
      });
      if (action === 'claim' && result.key) {
        setReceipt({ key: result.key, emailed: Boolean(result.emailed) });
        return;
      }
      if (action === 'start') setRobuxStarted(result.state !== 'private');
      setRobuxMessage(result.message
        || (result.state === 'not_owned' ? 'Buy the item on Roblox, then press Verify.' : result.state === 'claimable' ? 'Purchase found. Accept the terms and press Get my key.' : ''));
      if (result.state === 'claimable') setRobuxMessage('Purchase found. Accept the terms and press Get my key.');
      if (action === 'check' && result.state) setRobuxState(result.state);
      if (action === 'start' && result.state) setRobuxState(result.state);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not check your purchase.');
    } finally {
      setBusy(null);
    }
  }

  async function showReceipt() {
    if (!purchaseId || busy) return;
    setBusy('receipt');
    setError('');
    try {
      setReceipt(await request<{ key: string; emailed: boolean }>('receipt', { purchaseId }));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not retrieve your key.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      {sandbox && <p role="status" className="text-sm font-semibold text-amber-200">PayPal Sandbox checkout</p>}

      {purchaseId || receipt ? (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4">
          <h3 className="text-lg font-semibold text-white">Your Premium key</h3>
          {receipt ? (
            <>
              <p className="text-sm text-white/70">In Reiya, open Premium, paste your key, and select Activate. Keep your key private.</p>
              <input readOnly aria-label="Reiya Premium key" value={receipt.key} onFocus={event => event.target.select()}
                className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-white" />
              <button type="button" className={primaryButton} onClick={async () => {
                try { await navigator.clipboard.writeText(receipt.key); setCopied(true); }
                catch { setError('Select and copy the key manually.'); }
              }}>{copied ? 'Copied' : 'Copy key'}</button>
              {receipt.emailed && <p className="text-sm text-white/70">A copy was sent to your email.</p>}
            </>
          ) : (
            <>
              <p className="text-sm text-white/70">Once your payment is confirmed, you can retrieve your activation key here. Crypto payments can take a few minutes.</p>
              <button type="button" className={primaryButton} disabled={busy !== null} onClick={showReceipt}>
                {busy === 'receipt' ? 'Checking payment…' : 'Get my activation key'}
              </button>
            </>
          )}
        </div>
      ) : (
        <form className="space-y-4" onSubmit={activeMethod === 'crypto' ? payWithCrypto : checkout}>
          {cancelled && <p role="status" className="text-sm text-white/75">You returned from PayPal checkout. Select a plan to start again.</p>}
          {needsAccount && (
            <div className="rounded-xl border border-white/20 bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white">Log in or sign up to continue</p>
              <p className="mt-1 text-xs text-white/60">
                You need a client account to buy. Sign up with your email and confirm it with the code we send you, then you will come straight back here.
              </p>
              <a href={'/client/login?return=' + encodeURIComponent('/reiya?plan=' + plan + '#reiya-premium')} className={primaryButton + ' mt-3 w-full'}>
                Log in / Sign up
              </a>
            </div>
          )}
          <div className={'space-y-4' + (needsAccount ? ' pointer-events-none select-none opacity-40' : '')} aria-disabled={needsAccount}>
          <fieldset className="grid gap-2 sm:grid-cols-2" disabled={busy !== null}>
            <legend className="mb-2 text-sm font-medium text-white">Choose a plan · Free includes 20 accounts</legend>
            {plans.map(value => (
              <label key={value} className={
                'flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-white transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white/60 ' +
                (plan === value ? 'border-white/60 bg-white/10' : 'border-white/15 bg-white/[0.03] hover:border-white/40')
              }>
                <input type="radio" name="plan" value={value} checked={plan === value} className="mt-1 size-4 shrink-0 self-start accent-white"
                  onChange={() => { setPlan(value); setAccepted(false); setRobuxStarted(false); setRobuxState(''); setRobuxMessage(''); }} />
                <span className="min-w-0">
                  <strong className="flex items-center gap-2">
                    {REIYA_PLANS[value].label}
                    {value === 'business' && <span className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300">POPULAR</span>}
                  </strong>
                  <span className="text-sm text-white/75">€{REIYA_PLANS[value].amount} / {REIYA_PLANS[value].period}</span>
                  <ul className="mt-2 space-y-1 text-xs text-white/70">
                    {FEATURES[value].map(feature => <li key={feature}>✓ {feature}</li>)}
                  </ul>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="space-y-2">
            <p className="text-sm font-medium text-white">Pay with</p>
            <div className="grid grid-cols-3 gap-2">
              {methods.map(m => (
                <button key={m.id} type="button" disabled={!m.available || busy !== null} aria-pressed={activeMethod === m.id}
                  onClick={() => { setMethod(m.id); setError(''); }}
                  title={!m.available ? (m.note ?? 'Unavailable') : undefined}
                  className={'rounded-lg border px-2 py-2.5 text-center text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ' +
                    (activeMethod === m.id ? 'border-white/60 bg-white/10 text-white' : 'border-white/15 bg-white/[0.03] text-white/70 hover:border-white/40')}>
                  {m.label}
                  {!m.available && <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-wide text-white/50">{m.note ?? 'Unavailable'}</span>}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-4">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-white/75" aria-live="polite">
              {prepaid ? 'One-time purchase' : 'Recurring charge'}
              <strong className="text-base text-white">
                {activeMethod === 'robux' && robuxOption
                  ? robuxOption.price.toLocaleString() + ' R$ for ' + REIYA_PREPAID_TERM_DAYS + ' days'
                  : prepaid ? '€' + selected.amount + ' for ' + REIYA_PREPAID_TERM_DAYS + ' days' : '€' + selected.amount + ' every ' + selected.period}
              </strong>
            </p>
            {prepaid && <p className="text-xs text-white/55">Pay once for {REIYA_PREPAID_TERM_DAYS} days. It does not renew. Buy a new key when it ends.</p>}

            {activeMethod === 'robux' && robuxOption && (
              <div className="space-y-2">
                <label className="block text-sm text-white/80">Roblox username
                  <input value={username} onChange={event => { setUsername(event.target.value); setRobuxStarted(false); setRobuxState(''); }}
                    maxLength={20} autoComplete="off" disabled={busy !== null}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white" />
                </label>
                {!robuxStarted ? (
                  <button type="button" className={primaryButton + ' w-full'} disabled={busy !== null || !/^[A-Za-z0-9_]{3,20}$/.test(username.trim())}
                    onClick={() => robuxStep('start')}>Continue</button>
                ) : (
                  <div className="space-y-2">
                    <a href={robuxOption.url} target="_blank" rel="noopener noreferrer"
                      className="inline-block text-sm font-semibold text-white underline underline-offset-4">1. Buy the item on Roblox ({robuxOption.price.toLocaleString()} R$)</a>
                    <button type="button" className={primaryButton + ' w-full'} disabled={busy !== null} onClick={() => robuxStep('check')}>2. Verify my purchase</button>
                  </div>
                )}
                {robuxMessage && <p role="status" className="text-sm text-white/75">{robuxMessage}</p>}
              </div>
            )}

            {activeMethod === 'crypto' && <CryptoCoins />}
            {account.verified && account.email && (
              <p className="text-xs text-white/55">Your key is tied to <strong className="text-white/80">{account.email}</strong> and a copy will be emailed there.</p>
            )}

            <label className="flex items-start gap-3 text-sm leading-relaxed text-white/80">
              <input type="checkbox" required className="mt-1 size-4 shrink-0 accent-white" checked={accepted}
                disabled={(prepaid ? !prepaidEnabled : !checkoutEnabled) || busy !== null} onChange={event => setAccepted(event.target.checked)} />
              <span>
                I agree to the <a href="/reiya/policies#terms" target="_blank" rel="noopener noreferrer" className="underline">Terms</a> and{' '}
                <a href="/refund#reiya" target="_blank" rel="noopener noreferrer" className="underline">Refund &amp; Cancellation Policy</a>.
                {prepaid
                  ? ' This is a one-time ' + REIYA_PREPAID_TERM_DAYS + '-day purchase that does not renew, and I understand Robux and crypto payments are final.'
                  : ' I authorize €' + selected.amount + ' each ' + selected.period + ' until I cancel in PayPal.'}
              </span>
            </label>

            {activeMethod === 'paypal' && (
              <button className={primaryButton + ' w-full'} disabled={!checkoutEnabled || !accepted || busy !== null}
                aria-describedby={!checkoutEnabled ? 'reiya-checkout-availability' : undefined}>
                {busy === 'checkout' ? 'Opening PayPal…' : 'Continue with PayPal'}
              </button>
            )}
            {activeMethod === 'crypto' && (
              <button className={primaryButton + ' w-full'} disabled={!accepted || busy !== null}>
                {busy === 'checkout' ? 'Opening payment page…' : 'Pay €' + selected.amount + ' with crypto'}
              </button>
            )}
            {activeMethod === 'robux' && (
              <button type="button" className={primaryButton + ' w-full'} disabled={!accepted || robuxState !== 'claimable' || busy !== null}
                onClick={() => robuxStep('claim')}>
                {busy === 'checkout' ? 'Working…' : 'Get my key'}
              </button>
            )}
            {activeMethod === 'paypal' && !checkoutEnabled && (
              <p id="reiya-checkout-availability" role="status" className="text-sm text-white/75">
                PayPal checkout is currently unavailable on Seisen.
              </p>
            )}
            <a href="/reiya/policies#privacy" target="_blank" rel="noopener noreferrer"
              className="inline-block text-sm text-white/75 underline underline-offset-4">Privacy Policy</a>
          </div>
          </div>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
      <div className="border-t border-white/10 pt-4 text-sm">
        <Link href="/client/dashboard" className="font-semibold text-white underline underline-offset-4">Already have Reiya Premium?</Link>
        <p className="mt-1 text-white/70">Sign in to your Seisen client account to see it.</p>
      </div>
    </div>
  );
}
