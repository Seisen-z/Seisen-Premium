/** Every spelling of "paid" in the payments table: PayPal writes COMPLETED, fulfillment writes completed. */
const PAID_STATUSES = ['COMPLETED', 'completed', 'paid'];

export function isPaidStatus(status: unknown): boolean {
  return PAID_STATUSES.includes(String(status));
}

interface KeyOrder { tier?: string | null; payment_status?: string | null; generated_keys?: unknown }

/** The newest paid monthly order that has a key, i.e. the one a renewal extends. Expects newest first. */
export function findRenewableOrder<T extends KeyOrder>(orders: T[]): T | undefined {
  return orders.find(o => (o.tier || '').toLowerCase() === 'monthly' && isPaidStatus(o.payment_status)
    && Array.isArray(o.generated_keys) && o.generated_keys.length > 0);
}
