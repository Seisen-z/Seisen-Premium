'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { REIYA_PLANS, isReiyaPlan } from '@/lib/reiya-purchase';

type Purchase = {
  id: string;
  plan: string;
  purchasedAt: string;
  expiresAt: string;
  status: string;
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export default function ReiyaPremiumPanel({ email }: { email: string | null }) {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [message, setMessage] = useState('');
  const [keyRecoveryAvailable, setKeyRecoveryAvailable] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<{ orderId: string; message: string; error: boolean } | null>(null);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [copiedOrder, setCopiedOrder] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/client/reiya', { cache: 'no-store', signal: request.signal });
        if (response.status === 401) {
          setMessage('Sign out and sign in with the email you bought Reiya Premium with to see your purchases.');
          return;
        }
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!request.signal.aborted) {
          setPurchases(data.purchases);
          setKeyRecoveryAvailable(data.keyRecoveryAvailable === true);
        }
      } catch {
        if (!request.signal.aborted) setMessage('Reiya Premium purchases are temporarily unavailable.');
      }
    }

    if (email) void load();
    return () => request.abort();
  }, [email]);

  async function showKey(orderId: string) {
    if (pendingOrder) return;
    setPendingOrder(orderId);
    setRecovery(null);
    try {
      const response = await fetch('/api/client/reiya', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action: 'reveal' }), cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || typeof data.key !== 'string') {
        throw Error(typeof data.error === 'string' ? data.error : 'Could not load your key.');
      }
      setKeys(current => ({ ...current, [orderId]: data.key }));
    } catch (error) {
      setRecovery({ orderId, message: error instanceof Error ? error.message : 'Could not load your key.', error: true });
    } finally {
      setPendingOrder(null);
    }
  }

  async function copyKey(orderId: string) {
    try {
      await navigator.clipboard.writeText(keys[orderId]);
      setCopiedOrder(orderId);
      setTimeout(() => setCopiedOrder(current => (current === orderId ? null : current)), 2000);
    } catch {
      setRecovery({ orderId, message: 'Select and copy the key manually.', error: true });
    }
  }

  async function emailKey(orderId: string) {
    if (pendingOrder) return;
    setPendingOrder(orderId);
    setRecovery(null);
    try {
      const response = await fetch('/api/client/reiya', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }), cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || data.emailed !== true) {
        throw Error(typeof data.error === 'string' ? data.error : 'Could not email your key.');
      }
      setRecovery({ orderId, message: 'Key sent to your account email.', error: false });
    } catch (error) {
      setRecovery({ orderId, message: error instanceof Error ? error.message : 'Could not email your key.', error: true });
    } finally {
      setPendingOrder(null);
    }
  }

  return (
    <section aria-labelledby="client-reiya" className="space-y-4 rounded-xl border border-[#252525] bg-[#101010] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="client-reiya" className="font-semibold text-white">Reiya Premium</h2>
        <Link href="/reiya" className="text-sm text-[var(--accent)] hover:underline">View Reiya Premium</Link>
      </div>
      {message ? <p role="status" className="text-sm text-white/70">{message}</p>
        : purchases === null ? <p role="status" className="text-sm text-white/70">Loading your Reiya purchases…</p>
        : purchases.length === 0 ? <p className="text-sm text-white/70">No Reiya Premium purchases match your verified email.</p>
        : (
          <ul className="divide-y divide-white/10">
            {purchases.map(purchase => (
              <li key={purchase.id} className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_1fr_auto] sm:items-start sm:gap-4">
                <div>
                  <p className="font-semibold text-white">{isReiyaPlan(purchase.plan) ? REIYA_PLANS[purchase.plan].label : purchase.plan}</p>
                  <p className="text-white/65">Purchased {dateFormat.format(new Date(purchase.purchasedAt))}</p>
                </div>
                {purchase.status === 'Active' || purchase.status === 'Expired' ? (
                  <p className="text-white/65">{purchase.status === 'Expired' ? 'Expired ' : 'Access through '}
                    {dateFormat.format(new Date(purchase.expiresAt))}
                  </p>
                ) : <span />}
                <div className="space-y-2">
                  <p className={purchase.status === 'Active' ? 'text-[var(--accent)]' : 'text-white/70'}>{purchase.status}</p>
                  {purchase.status === 'Active' && (keys[purchase.id] ? (
                    <div className="space-y-2">
                      <input readOnly aria-label="Reiya Premium key" value={keys[purchase.id]} onFocus={event => event.target.select()}
                        className="w-full min-w-[16rem] rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-white" />
                      <div className="flex gap-2">
                        <button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-medium text-white hover:bg-white/10"
                          onClick={() => void copyKey(purchase.id)}>{copiedOrder === purchase.id ? 'Copied' : 'Copy key'}</button>
                        <button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-medium text-white/70 hover:bg-white/10"
                          onClick={() => setKeys(current => { const next = { ...current }; delete next[purchase.id]; return next; })}>Hide</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-medium text-white hover:bg-white/10 disabled:opacity-50"
                      disabled={pendingOrder !== null} onClick={() => void showKey(purchase.id)}>
                      {pendingOrder === purchase.id ? 'Loading…' : 'Show my key'}
                    </button>
                  ))}
                  {purchase.status === 'Active' && keyRecoveryAvailable && (
                    <button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-medium text-white hover:bg-white/10 disabled:opacity-50"
                      disabled={pendingOrder !== null} onClick={() => void emailKey(purchase.id)}>
                      {pendingOrder === purchase.id ? 'Sending…' : 'Email me my key'}
                    </button>
                  )}
                  {recovery?.orderId === purchase.id && (
                    <p role={recovery.error ? 'alert' : 'status'} className={recovery.error ? 'text-red-200' : 'text-white/75'}>{recovery.message}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
