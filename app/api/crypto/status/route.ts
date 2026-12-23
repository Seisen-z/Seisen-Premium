import { NextRequest, NextResponse } from 'next/server';
import { TicketDatabase } from '@/lib/server/db';
import { CRYPTO_ORDER_ID } from '@/lib/server/nowpayments';
import { rateLimit, rateLimitResponse, getClientIp } from '@/lib/server/rate-limit';

/** Polled by the checkout page after the buyer returns from the crypto payment page. */
export async function GET(req: NextRequest) {
  const limitResult = rateLimit(`crypto:status:${getClientIp(req)}`, 60, 60_000);
  if (!limitResult.allowed) return rateLimitResponse(limitResult);

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!CRYPTO_ORDER_ID.test(id)) return NextResponse.json({ error: 'Invalid order' }, { status: 400 });

  const payment = await new TicketDatabase().getPayment(id);
  const keys: string[] = payment?.generated_keys ?? [];
  if (!payment || keys.length === 0) {
    return NextResponse.json({ status: payment?.payment_status === 'key_failed' ? 'key_failed' : 'pending' });
  }
  return NextResponse.json({
    status: 'completed',
    keys,
    tier: payment.tier,
    amount: payment.amount,
    currency: payment.currency,
    email: payment.payer_email || '',
    payerId: payment.payer_id || '',
  });
}
