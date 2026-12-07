import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { VatCalculator } from '@/lib/server/vat';
import { TicketDatabase } from '@/lib/server/db';
import { rateLimit, rateLimitResponse, getClientIp } from '@/lib/server/rate-limit';
import { cryptoSwitchedOn } from '@/lib/premium-plans';
import { CRYPTO_PRICING, createInvoice, nowPaymentsConfigured } from '@/lib/server/nowpayments';
import { readCheckoutBuyer, EMAIL_NOT_VERIFIED_MESSAGE } from '@/lib/server/clientSession';

export async function POST(req: NextRequest) {
  try {
    const limitResult = rateLimit(`crypto:create-order:${getClientIp(req)}`, 8, 60_000);
    if (!limitResult.allowed) return rateLimitResponse(limitResult);

    // Temporary switch: payments already in flight still complete through the webhook.
    if (!cryptoSwitchedOn() || !nowPaymentsConfigured()) {
      return NextResponse.json({ error: 'Crypto payments are not available right now.' }, { status: 503 });
    }

    // Discord login is required. Only the signed, httpOnly login cookie is trusted (the plain `discord_session`
    // cookie is readable and forgeable client-side, so it must not gate a payment).
    const { discord, email: verifiedEmail } = readCheckoutBuyer(req.headers.get('cookie'));
    if (!discord?.id) {
      return NextResponse.json({ error: 'Please log in with Discord before paying with crypto.' }, { status: 401 });
    }
    // The buyer must have signed up and verified their email (Resend code) in the client portal first.
    if (!verifiedEmail) {
      return NextResponse.json({ error: EMAIL_NOT_VERIFIED_MESSAGE, code: 'EMAIL_NOT_VERIFIED' }, { status: 403 });
    }

    const body = await req.json();
    const tier = String(body.tier || '');
    if (!CRYPTO_PRICING[tier]) return NextResponse.json({ error: 'Invalid tier' }, { status: 400 });
    const quantity = Math.max(1, Math.min(10, parseInt(String(body.quantity || '1'), 10) || 1));

    // Crypto shares the PayPal key pool.
    const stock = (await new TicketDatabase().getPaymentMethodStocks())[tier]?.paypal ?? 0;
    if (stock < quantity) {
      return NextResponse.json({ error: `Not enough stock. Only ${stock} left for this plan.` }, { status: 409 });
    }

    const base = CRYPTO_PRICING[tier] * quantity;
    const tax = VatCalculator.calculateTax(base, VatCalculator.getCountryFromRequest(req));

    const orderId = 'NP-' + randomBytes(16).toString('hex');
    const origin = req.nextUrl.origin;
    const { invoiceUrl } = await createInvoice({
      amount: tax.totalAmount,
      orderId,
      meta: {
        t: tier, q: quantity, d: discord.id, g: discord.tag, a: discord.avatar, e: verifiedEmail,
      },
      description: 'Seisen Hub Premium',
      callbackUrl: origin + '/api/crypto/webhook',
      successUrl: `${origin}/premium?plan=${tier}&crypto_order=${orderId}`,
      cancelUrl: `${origin}/premium?plan=${tier}&canceled=true`,
    });

    return NextResponse.json({ invoiceUrl, orderId });
  } catch (error: any) {
    console.error('Crypto create-order error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create crypto order' }, { status: 500 });
  }
}
