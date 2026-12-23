import { PREMIUM_PLANS } from '@/lib/premium-plans';
import { NextRequest, NextResponse } from 'next/server';
import { findRenewableOrder } from '@/lib/order-status';
import { signedInOrders } from '@/lib/server/client-orders';
import { PayPalSDK } from '@/lib/server/paypal';
import { rateLimit, rateLimitResponse, getClientIp } from '@/lib/server/rate-limit';

const RENEWAL_PRICE = PREMIUM_PLANS.monthly.price;

export async function POST(req: NextRequest) {
  try {
    const limitResult = rateLimit(`paypal:create-renew-order:${getClientIp(req)}`, 5, 60_000);
    if (!limitResult.allowed) return rateLimitResponse(limitResult);

    // Check before taking money that there is a key to extend.
    const client = await signedInOrders(req.headers.get('cookie'));
    if (!client?.discord) {
      return NextResponse.json({ error: 'Discord login is required.' }, { status: 401 });
    }
    if (!findRenewableOrder(client.orders)) {
      return NextResponse.json({ error: 'No monthly key found for your account.' }, { status: 404 });
    }

    const paypal = new PayPalSDK({
      clientId: process.env.PAYPAL_CLIENT_ID || '',
      clientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
      sandboxMode: process.env.PAYPAL_SANDBOX === 'true',
    });

    const frontendUrl = req.nextUrl.origin;

    const order = await paypal.createOrder({
      amount: RENEWAL_PRICE,
      currency: 'EUR',
      description: 'Seisen Hub Monthly Key Renewal (+30 days)',
      tier: 'monthly_renewal',
      returnUrl: `${frontendUrl}/client/renew`,
      cancelUrl: `${frontendUrl}/client/renew?canceled=true`,
    });

    return NextResponse.json(order);
  } catch (error: any) {
    console.error('Create Renew Order Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create order' }, { status: 500 });
  }
}
