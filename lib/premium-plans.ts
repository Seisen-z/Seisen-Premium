/** Seisen Premium plans sold on the site: one-time keys, nothing renews. Prices are EUR before VAT. `days: null` means the key never expires. */
export const PREMIUM_PLANS = {
  weekly:   { days: 7,    price: 4.99,  robux: 0,    robuxItem: null as number | null,        label: '1 week',   note: 'Access for 7 days',  validityMinutes: 10080 },
  monthly:  { days: 30,   price: 11.99, robux: 1900, robuxItem: 16902308978 as number | null, label: '1 month',  note: 'Access for 30 days', validityMinutes: 43200 },
  lifetime: { days: null, price: 19.99, robux: 0,    robuxItem: null as number | null,        label: 'Lifetime', note: 'Never expires',      validityMinutes: 0 },
} as const;

export type PremiumPlan = keyof typeof PREMIUM_PLANS;
export const PREMIUM_PLAN_ORDER: PremiumPlan[] = ['weekly', 'monthly', 'lifetime'];

export function isPremiumPlan(value: unknown): value is PremiumPlan {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PREMIUM_PLANS, value);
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
export const CRYPTO_ENABLED = true;

export function cryptoSwitchedOn(): boolean {
  return CRYPTO_ENABLED && process.env.NEXT_PUBLIC_CRYPTO_ENABLED === 'true';
}

/** The payment methods that are switched on, as text: "PayPal" or "PayPal and crypto". */
export function paymentMethodsText(): string {
  const methods = ['PayPal'];
  if (PREMIUM_PLAN_ORDER.some(robuxAvailable)) methods.push('Robux');
  if (cryptoSwitchedOn()) methods.push('crypto');
  return methods.length > 1 ? methods.slice(0, -1).join(', ') + ' and ' + methods.at(-1) : methods[0];
}
