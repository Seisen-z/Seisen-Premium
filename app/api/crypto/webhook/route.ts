import { NextRequest, NextResponse } from 'next/server';
import { TicketDatabase } from '@/lib/server/db';
import { createJunkieFromEnv } from '@/lib/server/junkie';
import { fulfillOrder } from '@/lib/server/fulfillment';
import { REIYA_CRYPTO_ORDER_ID, fulfillReiyaCryptoPayment } from '@/lib/server/reiya-prepaid';
import {
  CRYPTO_ORDER_ID, CRYPTO_PRICING, parseMeta, verifyIpnSignature,
} from '@/lib/server/nowpayments';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  if (!verifyIpnSignature(body, req.headers.get('x-nowpayments-sig'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Only a fully completed payment releases a key. Waiting/confirming/partially_paid/failed/expired are ignored.
  if (body.payment_status !== 'finished') return NextResponse.json({ received: true });

  const orderId = String(body.order_id || '');

  // Reiya Premium orders are handled separately from Seisen Premium keys.
  if (REIYA_CRYPTO_ORDER_ID.test(orderId)) {
    try {
      await fulfillReiyaCryptoPayment(body);
    } catch (error) {
      console.error('Reiya crypto fulfillment error:', orderId, error);
      return NextResponse.json({ error: 'Fulfillment failed' }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  const meta = parseMeta(body.order_description);
  if (!CRYPTO_ORDER_ID.test(orderId) || !meta) return NextResponse.json({ received: true });

  // The invoice amount must cover the plan price (it also includes VAT on top).
  const expectedBase = CRYPTO_PRICING[meta.t] * meta.q;
  const charged = Number(body.price_amount);
  if (String(body.price_currency).toLowerCase() !== 'eur' || !Number.isFinite(charged) || charged < expectedBase) {
    console.error('Crypto webhook amount mismatch:', orderId, body.price_amount, body.price_currency);
    return NextResponse.json({ received: true });
  }

  try {
    await fulfillOrder(new TicketDatabase(), {
      transactionId: orderId,
      tier: meta.t,
      quantity: meta.q,
      paymentMethod: 'paypal', // crypto shares the PayPal key pool
      decrementStock: true,
      amountPerUnit: Number((charged / meta.q).toFixed(2)),
      currency: 'EUR',
      currencySymbol: '€',
      payerId: String(body.payment_id || 'NOWPAYMENTS'),
      customerEmail: meta.e || '',
      discordId: meta.d,
      discordTag: meta.g,
      discordAvatar: meta.a,
      providerLabel: 'Crypto',
      embedColor: 0x26a17b,
      junkie: createJunkieFromEnv(),
    });
  } catch (error) {
    console.error('Crypto fulfillment error:', orderId, error);
    // Non-2xx makes NOWPayments retry the notification.
    return NextResponse.json({ error: 'Fulfillment failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
