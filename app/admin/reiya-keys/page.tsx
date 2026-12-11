'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Order = {
  id: string; plan: string; created_at: string; payer_email: string | null; payment_provider: string | null;
  refunded_at: string | null; revoked_at: string | null; has_key: boolean;
};

export default function AdminReiyaKeysPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  const token = () => localStorage.getItem('adminToken') ?? '';

  useEffect(() => {
    if (!token()) { router.replace('/admin'); return; }
    fetch('/api/admin/reiya-keys', { headers: { Authorization: 'Bearer ' + token() }, cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) { localStorage.removeItem('adminToken'); router.replace('/admin'); return; }
        setOrders((await r.json()).orders ?? []);
      })
      .catch(() => setError('Failed to load orders'));
  }, [router]);

  async function reveal(id: string) {
    setError('');
    const r = await fetch('/api/admin/reiya-keys', {
      method: 'POST', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: id }),
    });
    const d = await r.json();
    if (!r.ok) return setError(d.error ?? 'Failed');
    setKeys((k) => ({ ...k, [id]: d.key }));
    setTimeout(() => setKeys((k) => { const n = { ...k }; delete n[id]; return n; }), 30000); // auto-hide
  }

  const shown = orders.filter((o) =>
    (o.payer_email ?? '').toLowerCase().includes(filter.toLowerCase()) || o.id.startsWith(filter.toLowerCase()));

  return (
    <main style={{ maxWidth: 960, margin: '40px auto', padding: 16, fontFamily: 'sans-serif', color: '#ddd' }}>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>Reiya Premium keys</h1>
      <p style={{ opacity: 0.6, fontSize: 13, marginBottom: 16 }}>
        Admin only. A key is decrypted on request, shown for 30 seconds, and every reveal is logged.
      </p>
      <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by email or order id"
        style={{ width: '100%', padding: 8, marginBottom: 12, background: '#111', color: '#ddd', border: '1px solid #333', borderRadius: 6 }} />
      {error && <p style={{ color: '#f66' }}>{error}</p>}
      {shown.map((o) => (
        <div key={o.id} style={{ border: '1px solid #2a2a2a', borderRadius: 8, padding: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <b>{o.plan}</b> · {o.payment_provider ?? 'paypal'} · {new Date(o.created_at).toLocaleString()}
              {o.refunded_at && ' · refunded'}{o.revoked_at && ' · revoked'}
              <div style={{ opacity: 0.7, fontSize: 13 }}>{o.payer_email ?? 'no email'} · {o.id}</div>
            </div>
            {o.has_key
              ? <button onClick={() => reveal(o.id)}>Reveal key</button>
              : <span style={{ opacity: 0.5 }}>no key yet</span>}
          </div>
          {keys[o.id] && (
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <code style={{ wordBreak: 'break-all', background: '#111', padding: 6, borderRadius: 4, flex: 1 }}>{keys[o.id]}</code>
              <button onClick={() => navigator.clipboard.writeText(keys[o.id])}>Copy</button>
            </div>
          )}
        </div>
      ))}
    </main>
  );
}
