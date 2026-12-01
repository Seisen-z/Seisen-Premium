/** Seisen Premium plans sold on the site: one-time keys, nothing renews. Prices are EUR before VAT. */
export const PREMIUM_PLANS = {
  monthly:    { months: 1,  price: 6,  robux: 1900,  robuxItem: 16902308978, label: '1 month',   validityMinutes: 43200 },
  quarterly:  { months: 3,  price: 16, robux: 4800,  robuxItem: 16906166414, label: '3 months',  validityMinutes: 129600 },
  semiannual: { months: 6,  price: 30, robux: 9100,  robuxItem: 16902292085, label: '6 months',  validityMinutes: 259200 },
  annual:     { months: 12, price: 60, robux: 18000, robuxItem: 16902275876, label: '12 months', validityMinutes: 525600 },
} as const;

export type PremiumPlan = keyof typeof PREMIUM_PLANS;
export const PREMIUM_PLAN_ORDER: PremiumPlan[] = ['monthly', 'quarterly', 'semiannual', 'annual'];

export function isPremiumPlan(value: unknown): value is PremiumPlan {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PREMIUM_PLANS, value);
}

/** Percent saved versus paying monthly for the same period (0 for the monthly plan). */
export function planDiscount(plan: PremiumPlan): number {
  const { months, price } = PREMIUM_PLANS[plan];
  const full = PREMIUM_PLANS.monthly.price * months;
  return Math.round((1 - price / full) * 100);
}

/**
 * The Roblox catalog item bought with Robux for a plan is `robuxItem` in the table above.
 * A plan with `robuxItem: null` has no item yet, so it cannot be paid with Robux.
 */
export function robuxItemId(plan: PremiumPlan): number | null {
  return PREMIUM_PLANS[plan].robuxItem;
}

/** Master switch for paying with Robux. Set to true again when the Roblox items are ready. */
export const ROBUX_ENABLED = false;

export function robuxAvailable(plan: PremiumPlan): boolean {
  return ROBUX_ENABLED && robuxItemId(plan) !== null;
}

/**
 * Master switch for paying with crypto (Seisen Premium and Reiya). It stays off until this is true AND
 * NEXT_PUBLIC_CRYPTO_ENABLED=true is set in the environment, so a stray env value can't turn it on by itself.
 */
export const CRYPTO_ENABLED = false;

export function cryptoSwitchedOn(): boolean {
  return CRYPTO_ENABLED && process.env.NEXT_PUBLIC_CRYPTO_ENABLED === 'true';
}
