// Bumped when the plans or billing terms change; checkout records the version the buyer accepted.
export const REIYA_TERMS_VERSION = 'seisen-reiya-2026-12-09';
export const REIYA_PURCHASE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Reiya plans. `accounts` (null = unlimited) and `cloud` are enforced by the Reiya desktop app. */
export const REIYA_PLANS = {
  pro: { amount: '4.99', interval: 'MONTH', label: 'Pro', period: 'month', accounts: 50 as number | null, cloud: false },
  business: { amount: '9.99', interval: 'MONTH', label: 'Business', period: 'month', accounts: null as number | null, cloud: true },
} as const;
export type ReiyaPlan = keyof typeof REIYA_PLANS;

/** A Reiya plan. */
export function isReiyaPlan(value: unknown): value is ReiyaPlan {
  return value === 'pro' || value === 'business';
}

/** The tier the desktop app enforces (anything unknown is treated as Business). */
export function reiyaTier(plan: unknown): ReiyaPlan {
  return plan === 'pro' ? 'pro' : 'business';
}

/** Robux and crypto purchases are one-time: a fixed term, no renewal. */
export const REIYA_PREPAID_TERM_DAYS = 30;
export type ReiyaPayMethod = 'paypal' | 'robux' | 'crypto';

/**
 * Reiya paid with Robux: one Roblox catalog item per plan, bought once for REIYA_PREPAID_TERM_DAYS days.
 * Fill in `item` (the number in the item's Roblox URL) and `price` (Robux) for each plan.
 * A plan with `item: null` cannot be paid with Robux. Robux is also gated by ROBUX_ENABLED in lib/premium-plans.ts.
 */
export const REIYA_ROBUX: Record<ReiyaPlan, { item: number | null; price: number | null }> = {
  pro: { item: 16902042849, price: 1500 },
  business: { item: 16902282158, price: 3200 },
};
