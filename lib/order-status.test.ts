import test from 'node:test';
import assert from 'node:assert/strict';
import { findRenewableOrder, isPaidStatus } from './order-status.ts';

test('every stored spelling of paid counts, other statuses do not', () => {
  for (const s of ['COMPLETED', 'completed', 'paid']) assert.equal(isPaidStatus(s), true, s);
  for (const s of ['processing', 'key_failed', 'PENDING', 'FAILED', '', null, undefined]) assert.equal(isPaidStatus(s), false, String(s));
});

test('a renewal extends the newest paid monthly order with a key', () => {
  const order = (id: number, tier: string, payment_status: string, generated_keys: unknown) => ({ id, tier, payment_status, generated_keys });
  assert.equal(findRenewableOrder([
    order(1, 'weekly', 'completed', ['a']), order(2, 'monthly', 'processing', ['b']), order(3, 'monthly', 'completed', []),
    order(4, 'Monthly', 'completed', ['c']), order(5, 'monthly', 'COMPLETED', ['d']),
  ])?.id, 4);
  assert.equal(findRenewableOrder([order(1, 'monthly', 'completed', null)]), undefined);
});
