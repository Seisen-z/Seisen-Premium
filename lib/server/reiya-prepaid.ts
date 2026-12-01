import 'server-only';

import { randomBytes, randomUUID } from 'node:crypto';
import {
  REIYA_PLANS, REIYA_PREPAID_TERM_DAYS, REIYA_PURCHASE_ID, REIYA_TERMS_VERSION, isReiyaPlan, type ReiyaPlan,
} from '@/lib/reiya-purchase';
import {
  CLAIM_TTL_SECONDS, REIYA_SITE_ORIGIN, ReiyaPurchaseError, database, digest, fulfillPrepaidOrder, limit,
  reiyaPrepaidEnabled, type Order,
} from '@/lib/server/reiya-purchase';
import { ROBUX_ENABLED } from '@/lib/premium-plans';
import { createInvoice, nowPaymentsConfigured } from '@/lib/server/nowpayments';
import { RobloxIntegration } from '@/lib/server/roblox';
import { readSignedValue, signValue } from '@/lib/server/clientSession';

export { CLAIM_TTL_SECONDS };

/** A Reiya crypto invoice id, used as the order's external_id and sent to the payment provider. */
export const REIYA_CRYPTO_ORDER_ID = /^NR-[a-f0-9]{32}$/;
export const REIYA_ROBUX_COOKIE = 'reiya_robux_order';
const ROBUX_ORDER_TTL_SECONDS = 2 * 60 * 60;
const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same-origin check for Robux and crypto checkout (no PayPal needed). */
export function prepaidOrigin(request: Request): string {
  if (!reiyaPrepaidEnabled()) throw new ReiyaPurchaseError(503, 'Reiya Premium is temporarily unavailable.');
  const origin = request.headers.get('origin');
  const url = new URL(request.url);
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (origin === url.origin && (origin === REIYA_SITE_ORIGIN || local)) return origin;
  throw new ReiyaPurchaseError(403, 'Open the Reiya purchase page to continue.');
}

// ── Robux items (configured by the site owner in the environment) ──────────────────────────────────────
export interface ReiyaRobuxItem { itemId: number; price: number }

export function reiyaRobuxItem(plan: ReiyaPlan): ReiyaRobuxItem | null {
  if (!ROBUX_ENABLED) return null;
  const name = plan.toUpperCase();
  const itemId = Number(process.env['REIYA_ROBUX_' + name + '_ITEM_ID']);
  const price = Number(process.env['REIYA_ROBUX_' + name + '_PRICE']);
  return Number.isSafeInteger(itemId) && itemId > 0 && Number.isFinite(price) && price > 0 ? { itemId, price } : null;
}

export function reiyaCryptoEnabled(): boolean {
  return reiyaPrepaidEnabled() && process.env.NEXT_PUBLIC_CRYPTO_ENABLED === 'true' && nowPaymentsConfigured();
}

function readPlan(value: unknown): ReiyaPlan {
  if (!isReiyaPlan(value)) throw new ReiyaPurchaseError(400, 'Select a plan.');
  return value;
}

function requireConsent(value: Record<string, unknown>) {
  if (value.accepted !== true || value.termsVersion !== REIYA_TERMS_VERSION) {
    throw new ReiyaPurchaseError(400, 'Accept the current terms to continue.');
  }
}

function readEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email && email.length <= 254 && EMAIL.test(email) ? email : null;
}

function consent(plan: ReiyaPlan, ip: string, extra: object) {
  return {
    version: REIYA_TERMS_VERSION, accepted: true, plan, one_time: true, term_days: REIYA_PREPAID_TERM_DAYS,
    accepted_at: new Date().toISOString(), request_hash: digest('consent', ip), ...extra,
  };
}

// ── Robux ──────────────────────────────────────────────────────────────────────────────────────────────
type RobuxSession = { userId: number; username: string; plan: ReiyaPlan; baseline: number[]; exp: number };
type Ownership =
  | { state: 'not_owned' | 'private' | 'owned_before' | 'used'; message?: string }
  | { state: 'claimable'; uaid: number; transactionId: string };

const roblox = new RobloxIntegration();

async function ownership(session: RobuxSession, item: ReiyaRobuxItem): Promise<Ownership> {
  const owned = await roblox.listOwnedUaids(session.userId, item.itemId);
  if (owned.error) return { state: 'private', message: owned.error };
  let sawUsed = false;
  let sawBefore = false;
  for (const uaid of [...owned.uaids].sort((a, b) => b - a)) {
    const transactionId = roblox.generateTransactionId(session.userId, item.itemId, uaid);
    const [existing] = await database<{ id: string }[]>('seisen_reiya_orders?external_id=eq.' + encodeURIComponent(transactionId) + '&select=id');
    if (existing) { sawUsed = true; continue; }
    if (session.baseline.includes(uaid)) { sawBefore = true; continue; }
    return { state: 'claimable', uaid, transactionId };
  }
  if (sawBefore) {
    return { state: 'owned_before', message: 'You already owned this item before starting checkout. To claim it, open a support ticket on our Discord.' };
  }
  if (sawUsed) {
    return { state: 'used', message: 'This item already received a key. To get a new key, delete it from your Roblox inventory and buy it again.' };
  }
  return { state: 'not_owned' };
}

function robuxItem(plan: ReiyaPlan): ReiyaRobuxItem {
  const item = reiyaRobuxItem(plan);
  if (!item) throw new ReiyaPurchaseError(503, 'Robux payment is not available for this plan yet.');
  return item;
}

function describe(result: Ownership) {
  return { state: result.state, message: 'message' in result ? result.message : undefined };
}

/** Step 1: pick the Roblox account. Takes a snapshot of the copies it already owns. */
export async function startReiyaRobux(value: unknown, ip: string) {
  const body = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const plan = readPlan(body.plan);
  const item = robuxItem(plan);
  await limit('reiya-robux:' + ip, 40, 600);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  if (!USERNAME.test(username)) throw new ReiyaPurchaseError(400, 'Enter a valid Roblox username (3-20 letters, numbers or underscores).');
  let userId: number;
  try { userId = await roblox.getUserIdFromUsername(username); }
  catch { throw new ReiyaPurchaseError(404, 'Roblox user not found.'); }
  if ((await roblox.getBlockedUserIds()).has(userId)) {
    throw new ReiyaPurchaseError(403, 'This Roblox account belongs to the item creator or staff and cannot be used to claim a key.');
  }
  const owned = await roblox.listOwnedUaids(userId, item.itemId);
  const session: RobuxSession = {
    userId, username, plan, baseline: owned.uaids, exp: Math.floor(Date.now() / 1000) + ROBUX_ORDER_TTL_SECONDS,
  };
  const state = owned.error ? { state: 'private' as const, message: owned.error } : describe(await ownership(session, item));
  return { cookie: signValue(session), ...state };
}

function readRobuxSession(raw: string | undefined, plan: ReiyaPlan): RobuxSession {
  const session = readSignedValue<RobuxSession>(raw);
  if (!session || session.plan !== plan) throw new ReiyaPurchaseError(400, 'Enter your Roblox username and press Continue first.');
  return session;
}

/** Step 2 and 3: check whether the item was bought, and on claim issue the key. */
export async function claimReiyaRobux(value: unknown, cookie: string | undefined, ip: string) {
  const body = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const plan = readPlan(body.plan);
  const item = robuxItem(plan);
  await limit('reiya-robux:' + ip, 40, 600);
  const session = readRobuxSession(cookie, plan);
  if ((await roblox.getBlockedUserIds()).has(session.userId)) {
    throw new ReiyaPurchaseError(403, 'This Roblox account belongs to the item creator or staff and cannot be used to claim a key.');
  }
  const result = await ownership(session, item);
  if (body.action === 'check') return describe(result);

  requireConsent(body);
  if (result.state !== 'claimable') {
    throw new ReiyaPurchaseError(400, ('message' in result && result.message)
      || "We can't see the item in your inventory yet. Buy it on Roblox first, then press Verify.");
  }
  const email = readEmail(body.email);
  const id = randomUUID();
  const claim = randomBytes(32).toString('hex');
  // external_id is UNIQUE and contains the item copy's own id, so a purchased copy can only be claimed once.
  const [order] = await database<Order[]>('seisen_reiya_orders', 'POST', {
    id, plan, claim_hash: digest('claim', claim), payment_provider: 'robux', external_id: result.transactionId,
    term_days: REIYA_PREPAID_TERM_DAYS, payer_email: email, payer_id: 'ROBLOX_' + session.userId,
    legal_consent: consent(plan, ip, { robux: item.price, roblox_user: session.userId }),
  });
  const fulfilled = await fulfillPrepaidOrder(order);
  await database('seisen_reiya_orders?id=eq.' + id, 'PATCH', { delivered_at: new Date().toISOString() });
  return { key: fulfilled.key, emailed: fulfilled.emailed, state: 'claimed' };
}

// ── Crypto ─────────────────────────────────────────────────────────────────────────────────────────────
export async function createReiyaCryptoPurchase(value: unknown, ip: string, origin: string) {
  if (!reiyaCryptoEnabled()) throw new ReiyaPurchaseError(503, 'Crypto payments are not available right now.');
  const body = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const plan = readPlan(body.plan);
  requireConsent(body);
  await limit('reiya-crypto:' + ip, 8, 3600);

  const purchaseId = randomUUID();
  const claim = randomBytes(32).toString('hex');
  const orderId = 'NR-' + randomBytes(16).toString('hex');
  const amount = Number(REIYA_PLANS[plan].amount);
  await database('seisen_reiya_orders', 'POST', {
    id: purchaseId, plan, claim_hash: digest('claim', claim), payment_provider: 'crypto', external_id: orderId,
    term_days: REIYA_PREPAID_TERM_DAYS, payer_email: readEmail(body.email),
    legal_consent: consent(plan, ip, { amount, currency: 'EUR' }),
  });
  const { invoiceUrl } = await createInvoice({
    amount, orderId, meta: { t: 'reiya', q: 1, r: plan, p: purchaseId },
    description: 'Reiya ' + REIYA_PLANS[plan].label + ' (' + REIYA_PREPAID_TERM_DAYS + ' days)',
    callbackUrl: origin + '/api/crypto/webhook',
    successUrl: origin + '/reiya?purchase=' + purchaseId,
    cancelUrl: origin + '/reiya?cancelled=1',
  });
  return { purchaseId, claim, invoiceUrl };
}

/** Called by the crypto payment webhook once the payment is finished. */
export async function fulfillReiyaCryptoPayment(body: { order_id?: unknown; order_description?: unknown; price_amount?: unknown; price_currency?: unknown }) {
  const orderId = String(body.order_id ?? '');
  let meta: { t?: string; r?: string; p?: string } | null = null;
  try { meta = JSON.parse(String(body.order_description ?? '')); } catch { /* invalid */ }
  if (!REIYA_CRYPTO_ORDER_ID.test(orderId) || meta?.t !== 'reiya' || !isReiyaPlan(meta.r)
      || typeof meta.p !== 'string' || !REIYA_PURCHASE_ID.test(meta.p)) return;
  const charged = Number(body.price_amount);
  if (String(body.price_currency).toLowerCase() !== 'eur' || !Number.isFinite(charged) || charged < Number(REIYA_PLANS[meta.r].amount)) {
    console.error('Reiya crypto amount mismatch:', orderId, body.price_amount, body.price_currency);
    return;
  }
  const [order] = await database<Order[]>('seisen_reiya_orders?id=eq.' + meta.p + '&external_id=eq.' + orderId + '&select=*');
  if (!order || order.plan !== meta.r || order.payment_provider !== 'crypto') return;
  await fulfillPrepaidOrder(order);
}
