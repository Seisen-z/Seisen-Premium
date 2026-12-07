import { TicketDatabase } from './db';
import { JunkieKeySystem, JunkieResponse } from './junkie';
import { EmailService } from './email';
import { sendDiscordWebhook, sendDiscordDM } from './discord';

const VALIDITY_MAP: Record<string, number> = { weekly: 168, monthly: 720, quarterly: 2160, semiannual: 4320, annual: 8760, annual_weekly: 8760, lifetime: 0 };
const KEY_ATTEMPTS = 3;

export interface FulfillOrderParams {
    transactionId: string;
    tier: string;
    quantity: number;
    /** Payment method key used for stock decrement (must match lib/server/db.ts's paymentMethods list). */
    paymentMethod: string;
    /** Whether this provider has a tracked stock pool to decrement. */
    decrementStock: boolean;
    amountPerUnit: number;
    currency: string;
    currencySymbol: string;
    payerId: string;
    customerEmail: string;
    discordId?: string;
    discordTag?: string;
    discordAvatar?: string;
    providerLabel: string;
    embedColor: number;
    junkie: JunkieKeySystem;
    /** Extra fields for the owner notification, e.g. which coin a crypto customer paid with. */
    extraFields?: { name: string; value: string; inline?: boolean }[];
    /** Send the key to the buyer's Discord DMs instead of emailing it. */
    deliverViaDiscord?: boolean;
}

export interface FulfillOrderResult {
    success: boolean;
    transactionId: string;
    tier: string;
    amount: number;
    currency: string;
    keys: string[];
    quantity: number;
    payerEmail: string;
    payerId: string;
    junkieError: string | null;
    junkieDetails?: any;
}

async function issueKeys(
    junkie: JunkieKeySystem,
    tier: string,
    quantity: number,
    validity: number,
    customerEmail: string,
    amountPerUnit: number,
    currency: string,
    transactionId: string,
    discordId?: string,
): Promise<{ allKeys: string[]; lastKeyResult: JunkieResponse | null }> {
    let allKeys: string[] = [];
    let lastKeyResult: JunkieResponse | null = null;

    for (let i = 0; i < quantity; i++) {
        // The key service occasionally fails transiently; the customer has already paid, so retry before giving up.
        let keyResult: JunkieResponse = { success: false, error: 'No attempt made' };
        for (let attempt = 1; attempt <= KEY_ATTEMPTS; attempt++) {
            keyResult = await junkie.generateKey({
                tier,
                validity,
                quantity: 1,
                userInfo: { email: customerEmail, payerId: 'Premium Purchase', discordId },
                paymentInfo: {
                    amount: amountPerUnit,
                    currency,
                    transactionId: `${transactionId}-${i + 1}`,
                },
            });
            if (keyResult.success && Array.isArray(keyResult.keys) && keyResult.keys.length > 0) break;
            console.error(`Key gen attempt ${attempt}/${KEY_ATTEMPTS} failed for unit ${i + 1}/${quantity} (${transactionId}):`, keyResult.error);
            if (attempt < KEY_ATTEMPTS) await new Promise(r => setTimeout(r, attempt * 1000));
        }
        lastKeyResult = keyResult;
        if (keyResult.success && Array.isArray(keyResult.keys) && keyResult.keys.length > 0) {
            allKeys = allKeys.concat(keyResult.keys);
        } else {
            console.error(`Key gen failed for unit ${i + 1}/${quantity} (${transactionId}):`, keyResult.error);
        }
    }

    return { allKeys, lastKeyResult };
}

async function notifyDiscord(params: FulfillOrderParams, amount: number, keys: string[]) {
    const { tier, quantity, transactionId, customerEmail, discordId, discordTag, providerLabel, embedColor, amountPerUnit, currencySymbol } = params;

    const keyDisplay = keys.length > 0
        ? keys.map((k, i) => `**Key ${i + 1}:** ||${k}||`).join('\n')
        : '⚠️ Key generation failed — check Junkie webhook';
    const amountDisplay = `${currencySymbol}${amountPerUnit}${quantity > 1 ? ` × ${quantity} = ${currencySymbol}${amount}` : ''}`;

    // Must be awaited: on serverless hosts the function is frozen once the response is sent,
    // which silently drops un-awaited requests. sendDiscordWebhook never throws.
    await sendDiscordWebhook(
        `<@442317061104861184> 💰 New ${providerLabel} Purchase!`,
        [{
            title: `💎 New Premium Purchase (${providerLabel})${quantity > 1 ? ` ×${quantity}` : ''}`,
            color: embedColor,
            fields: [
                { name: 'Tier',           value: tier.toUpperCase(),  inline: true },
                { name: 'Amount',         value: amountDisplay,       inline: true },
                { name: 'Quantity',       value: String(quantity),    inline: true },
                { name: 'Transaction ID', value: transactionId,       inline: false },
                { name: 'Customer Email', value: customerEmail || 'N/A', inline: false },
                ...(params.extraFields ?? []),
                { name: '🎮 Discord',    value: discordTag
                    ? `${discordTag} (ID: \`${discordId}\`)`
                    : '⚠️ Not linked',                                inline: false },
                { name: 'License Keys',   value: keyDisplay,          inline: false },
            ],
            timestamp: new Date().toISOString(),
        }]
    );
}

/** Delivers keys to the buyer: always by email when we have one, plus a Discord DM when requested (keys also stay on their client page). */
async function deliverKeys(emailService: EmailService, params: FulfillOrderParams, keys: string[]) {
    if (keys.length === 0) return;
    if (params.customerEmail) void emailService.sendKeyEmail(params.customerEmail, keys[0], params.tier, params.transactionId);
    if (params.deliverViaDiscord && params.discordId) {
        const lines = keys.map((k, i) => `**Key${keys.length > 1 ? ` ${i + 1}` : ''}:** ||${k}||`).join('\n');
        const sent = await sendDiscordDM(
            params.discordId,
            `✅ **Payment received, thank you!**\nYour ${params.tier} premium key (order \`${params.transactionId}\`):\n${lines}\n\nYou can also find it any time under Orders in your client portal.`,
        );
        if (!sent) console.warn(`Could not DM key for ${params.transactionId}; it is still available by email and on the client page.`);
    }
}

/**
 * Fulfills a paid order: atomically claims the transaction (relying on the
 * UNIQUE constraint on payments.transaction_id) so a confirm-endpoint call and
 * a provider webhook racing for the same transaction can't both decrement
 * stock and generate keys. Email/Discord notifications are fire-and-forget —
 * both already swallow their own errors, so there's nothing to await for.
 */
export async function fulfillOrder(db: TicketDatabase, params: FulfillOrderParams): Promise<FulfillOrderResult> {
    const { transactionId, tier, quantity, paymentMethod, decrementStock, amountPerUnit, currency, payerId, customerEmail, discordId, discordTag, discordAvatar, junkie } = params;
    const amount = amountPerUnit * quantity;
    const validity = VALIDITY_MAP[tier] ?? 168;
    const emailService = new EmailService();

    let claimed = true;
    try {
        await db.savePayment({
            transactionId,
            payerEmail: customerEmail,
            payerId,
            tier,
            amount,
            currency,
            status: 'processing',
            keys: [],
            discordId: discordId || undefined,
            discordTag: discordTag || undefined,
            discordAvatar: discordAvatar || undefined,
        });
    } catch (err: any) {
        if (err?.code === '23505') {
            claimed = false;
        } else {
            throw err;
        }
    }

    if (!claimed) {
        const existing = await db.getPayment(transactionId);
        if (existing?.generated_keys?.length > 0) {
            return {
                success: true, transactionId, tier: existing.tier, amount, currency,
                keys: existing.generated_keys, quantity, payerEmail: existing.payer_email, payerId,
                junkieError: null,
            };
        }

        // The claimant hasn't finished (or failed) — fill in keys without re-decrementing stock.
        const { allKeys, lastKeyResult } = await issueKeys(junkie, tier, quantity, validity, customerEmail, amountPerUnit, currency, transactionId, discordId);
        await db.updatePaymentKeys(transactionId, allKeys, allKeys.length > 0 ? 'completed' : 'key_failed');
        await deliverKeys(emailService, params, allKeys);
        return {
            success: allKeys.length > 0, transactionId, tier, amount, currency, keys: allKeys, quantity, payerEmail: customerEmail, payerId,
            junkieError: allKeys.length > 0 ? null : (lastKeyResult?.error || 'No keys generated'),
            junkieDetails: allKeys.length > 0 ? undefined : lastKeyResult?.details,
        };
    }

    if (decrementStock) {
        let anyDecremented = false;
        for (let i = 0; i < quantity; i++) {
            const ok = await db.decrementPaymentMethodStock(tier, paymentMethod, true);
            if (ok) anyDecremented = true;
            else console.warn(`⚠️ Could not decrement ${paymentMethod} stock for tier ${tier} (unit ${i + 1})`);
        }
        if (anyDecremented) void db.notifyDiscordBotOfStockChange();
    }

    const { allKeys, lastKeyResult } = await issueKeys(junkie, tier, quantity, validity, customerEmail, amountPerUnit, currency, transactionId, discordId);
    await db.updatePaymentKeys(transactionId, allKeys, allKeys.length > 0 ? 'completed' : 'key_failed');

    await deliverKeys(emailService, params, allKeys);

    await notifyDiscord(params, amount, allKeys);

    return {
        success: allKeys.length > 0, transactionId, tier, amount, currency, keys: allKeys, quantity, payerEmail: customerEmail, payerId,
        junkieError: allKeys.length > 0 ? null : (lastKeyResult?.error || 'No keys generated'),
        junkieDetails: allKeys.length > 0 ? undefined : lastKeyResult?.details,
    };
}

/**
 * Re-issues keys for a paid order that ended up without any (e.g. the key service
 * was down at purchase time). Refuses if the order already has keys so it can't
 * hand out duplicates.
 */
export async function reissueKeys(db: TicketDatabase, junkie: JunkieKeySystem, transactionId: string, quantity = 1) {
    const payment = await db.getPayment(transactionId);
    if (!payment) return { success: false as const, status: 404, error: 'Order not found' };
    if (Array.isArray(payment.generated_keys) && payment.generated_keys.length > 0) {
        return { success: false as const, status: 409, error: 'Order already has a key' };
    }
    if (payment.currency === 'ROBUX') {
        return { success: false as const, status: 400, error: 'Robux orders are not re-issued here' };
    }

    const tier = payment.tier as string;
    const amountPerUnit = (payment.amount || 0) / quantity;
    const { allKeys, lastKeyResult } = await issueKeys(junkie, tier, quantity, VALIDITY_MAP[tier] ?? 168, payment.payer_email, amountPerUnit, payment.currency, transactionId);
    await db.updatePaymentKeys(transactionId, allKeys, allKeys.length > 0 ? 'completed' : 'key_failed');

    if (allKeys.length === 0) {
        return { success: false as const, status: 502, error: lastKeyResult?.error || 'No keys generated' };
    }
    void new EmailService().sendKeyEmail(payment.payer_email, allKeys[0], tier, transactionId);
    return { success: true as const, keys: allKeys };
}
