import { createHmac, timingSafeEqual } from 'crypto';
import { PREMIUM_PLANS } from '@/lib/premium-plans';

/** Server-side authoritative prices in EUR (same as the PayPal flow). */
export const CRYPTO_PRICING: Record<string, number> = Object.fromEntries(
    Object.entries(PREMIUM_PLANS).map(([tier, plan]) => [tier, plan.price]),
);

/** Order ids we generate: "NP-" + 32 hex chars. Also used as the transaction id in `payments`. */
export const CRYPTO_ORDER_ID = /^NP-[a-f0-9]{32}$/;

/** What we stash in the invoice's order_description so the webhook knows who/what the payment is for. */
export interface CryptoOrderMeta {
    t: string;        // tier
    q: number;        // quantity
    d?: string;       // discord id
    g?: string;       // discord tag
    a?: string;       // discord avatar
    e?: string;       // email
    r?: string;       // Reiya plan (Reiya orders only)
    p?: string;       // Reiya purchase id (Reiya orders only)
}

function apiBase(): string {
    return process.env.NOWPAYMENTS_SANDBOX === 'true'
        ? 'https://api-sandbox.nowpayments.io/v1'
        : 'https://api.nowpayments.io/v1';
}

export function nowPaymentsConfigured(): boolean {
    return Boolean(process.env.NOWPAYMENTS_API_KEY && process.env.NOWPAYMENTS_IPN_SECRET);
}

export async function createInvoice(params: {
    amount: number;
    orderId: string;
    meta: CryptoOrderMeta;
    description: string;
    callbackUrl: string;
    successUrl: string;
    cancelUrl: string;
}): Promise<{ invoiceUrl: string }> {
    const response = await fetch(apiBase() + '/invoice', {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        headers: { 'x-api-key': process.env.NOWPAYMENTS_API_KEY || '', 'Content-Type': 'application/json' },
        body: JSON.stringify({
            price_amount: params.amount,
            price_currency: 'eur',
            order_id: params.orderId,
            order_description: JSON.stringify(params.meta),
            ipn_callback_url: params.callbackUrl,
            success_url: params.successUrl,
            cancel_url: params.cancelUrl,
            is_fee_paid_by_user: false,
        }),
    });
    if (!response.ok) {
        console.error('NOWPayments invoice error:', response.status, await response.text().catch(() => ''));
        throw new Error('Could not create the crypto invoice. Please try again.');
    }
    const data = await response.json() as { invoice_url?: string };
    if (!data.invoice_url || !/^https:\/\//.test(data.invoice_url)) throw new Error('Crypto provider returned no payment link.');
    return { invoiceUrl: data.invoice_url };
}

/** NOWPayments signs the JSON body with keys sorted alphabetically (recursively) using HMAC-SHA512. */
function sortKeys(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(sortKeys);
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.keys(value as object).sort().map(key => [key, sortKeys((value as Record<string, unknown>)[key])]),
        );
    }
    return value;
}

export function verifyIpnSignature(body: unknown, signature: string | null): boolean {
    const secret = process.env.NOWPAYMENTS_IPN_SECRET;
    if (!secret || !signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
    const expected = createHmac('sha512', secret).update(JSON.stringify(sortKeys(body))).digest('hex');
    return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature.toLowerCase(), 'hex'));
}

export function parseMeta(raw: unknown): CryptoOrderMeta | null {
    if (typeof raw !== 'string') return null;
    try {
        const meta = JSON.parse(raw) as CryptoOrderMeta;
        if (typeof meta.t !== 'string' || !CRYPTO_PRICING[meta.t]) return null;
        const q = Number(meta.q);
        if (!Number.isInteger(q) || q < 1 || q > 10) return null;
        return { ...meta, q };
    } catch {
        return null;
    }
}
