import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminSession } from '@/lib/server/adminSession';
import { database, unseal } from '@/lib/server/reiya-purchase';

const headers = { 'Cache-Control': 'no-store' };

function isAdmin(req: NextRequest) {
  return verifyAdminSession((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
}

type Row = {
  id: string; plan: string; created_at: string; payer_email: string | null; payment_provider: string | null;
  refunded_at: string | null; revoked_at: string | null; key_ciphertext: string | null;
};

/** Admin-only: lists Reiya Premium orders. Keys are never included here. */
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  const rows = await database<Row[]>(
    'seisen_reiya_orders?select=id,plan,created_at,payer_email,payment_provider,refunded_at,revoked_at,key_ciphertext&order=created_at.desc&limit=200',
  );
  return NextResponse.json({
    orders: rows.map(({ key_ciphertext, ...o }) => ({ ...o, has_key: !!key_ciphertext })),
  }, { headers });
}

/** Admin-only: reveals one customer's key so the admin can resend it when they forgot it. */
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  const { orderId } = await req.json().catch(() => ({}));
  if (typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(orderId)) {
    return NextResponse.json({ error: 'Invalid order id' }, { status: 400, headers });
  }
  const [order] = await database<Row[]>(`seisen_reiya_orders?id=eq.${orderId}&select=id,key_ciphertext`);
  if (!order?.key_ciphertext) return NextResponse.json({ error: 'No key stored for this order' }, { status: 404, headers });
  try {
    const key = unseal(order.key_ciphertext, 'delivery:' + order.id);
    console.warn('[admin] Reiya key revealed for order', order.id);
    return NextResponse.json({ key }, { headers });
  } catch {
    return NextResponse.json({ error: 'Could not decrypt (wrapping key mismatch)' }, { status: 500, headers });
  }
}
