-- One-time (prepaid) Reiya purchases paid with Robux or crypto.
-- PayPal orders stay recurring subscriptions. Robux and crypto orders buy a fixed term (term_days) and never renew.
begin;

alter table public.seisen_reiya_orders
  add column if not exists payment_provider text not null default 'paypal'
    check (payment_provider in ('paypal', 'robux', 'crypto')),
  add column if not exists external_id text unique,
  add column if not exists term_days integer check (term_days is null or term_days between 1 and 3660);

-- Like seisen_reiya_fulfill, but for orders that are not PayPal subscriptions.
-- Idempotent: a second call (for example a retried payment notification) returns the same license and never extends it.
create or replace function public.seisen_reiya_fulfill_prepaid(
  p_order uuid, p_key_hash text, p_key_cipher text, p_cloud_cipher text, p_expires timestamptz
) returns uuid language plpgsql set search_path = '' as $routine$
declare
  purchaser public.seisen_reiya_orders;
  license_id uuid;
begin
  select * into purchaser from public.seisen_reiya_orders where id = p_order for update;
  if not found or purchaser.payment_provider = 'paypal'
     or purchaser.refunded_at is not null or purchaser.revoked_at is not null or p_expires <= now() then
    return null;
  end if;
  select l.id into license_id from public.seisen_reiya_licenses l where l.order_id = p_order;
  if found then
    return license_id;
  end if;
  insert into public.seisen_reiya_licenses (order_id, key_hash, cloud_key_ciphertext, expires_at)
  values (p_order, p_key_hash, p_cloud_cipher, p_expires) returning id into license_id;
  update public.seisen_reiya_orders set key_ciphertext = p_key_cipher where id = p_order;
  return license_id;
end;
$routine$;

-- Revoke (and optionally mark refunded) one prepaid order by id. Crypto refunds are manual.
create or replace function public.seisen_reiya_revoke_order(p_order uuid, p_refunded boolean)
returns void language plpgsql set search_path = '' as $routine$
begin
  update public.seisen_reiya_orders
  set revoked_at = coalesce(revoked_at, now()),
      refunded_at = case when p_refunded then coalesce(refunded_at, now()) else refunded_at end,
      key_ciphertext = null
  where id = p_order and payment_provider <> 'paypal';
  if not found then return; end if;
  update public.seisen_reiya_licenses as l set revoked = true where l.order_id = p_order;
end;
$routine$;

revoke all on function public.seisen_reiya_fulfill_prepaid(uuid, text, text, text, timestamptz),
  public.seisen_reiya_revoke_order(uuid, boolean) from public, anon, authenticated;
grant execute on function public.seisen_reiya_fulfill_prepaid(uuid, text, text, text, timestamptz),
  public.seisen_reiya_revoke_order(uuid, boolean) to service_role;
commit;
