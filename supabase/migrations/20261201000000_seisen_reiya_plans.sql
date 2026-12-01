-- Reiya Pro and Business plans.
-- Pro (25 accounts, no cloud) and Business (50 accounts, cloud backup) replace the old Premium monthly/yearly plans.
-- The old plan only had sandbox test orders plus the owner's own key, so the tests are removed and the owner's
-- key becomes a permanent Business key.
begin;

alter table public.seisen_reiya_orders drop constraint if exists seisen_reiya_orders_plan_check;

-- Test orders (cascades to their keys, devices, sessions, backups and refund requests).
delete from public.seisen_reiya_orders
where plan in ('monthly', 'yearly') and id <> '40f91468-6b3c-4768-83cd-6cae23f6cc18';

-- The owner's key ("Seisen"): Business, never expires.
update public.seisen_reiya_orders set plan = 'business' where id = '40f91468-6b3c-4768-83cd-6cae23f6cc18';
update public.seisen_reiya_licenses
set expires_at = '2099-12-31T00:00:00Z', revoked = false, billing_inactive = false
where order_id = '40f91468-6b3c-4768-83cd-6cae23f6cc18';

alter table public.seisen_reiya_orders
  add constraint seisen_reiya_orders_plan_check check (plan in ('pro', 'business'));

-- Same as before, but also returns the order's plan so the app knows the account limit.
create or replace function public.seisen_reiya_activate(p_hash text, p_device text, p_token text, p_name text)
returns jsonb language plpgsql set search_path = '' as $routine$
declare license public.seisen_reiya_licenses; order_plan text;
begin
  select * into license from public.seisen_reiya_licenses where key_hash = p_hash for update;
  if not found or license.revoked or license.billing_inactive or license.expires_at <= now() then
    return jsonb_build_object('error', 'inactive');
  end if;
  if not exists (select 1 from public.seisen_reiya_devices where license_id = license.id and device_hash = p_device) then
    if (select count(*) from public.seisen_reiya_devices where license_id = license.id) >= license.max_devices then
      return jsonb_build_object('error', 'device_limit');
    end if;
    insert into public.seisen_reiya_devices (license_id, device_hash) values (license.id, p_device);
  end if;
  if length(p_name) > 0 then
    update public.seisen_reiya_licenses set display_name = left(p_name, 48)
    where id = license.id returning * into license;
  end if;
  select o.plan into order_plan from public.seisen_reiya_orders o where o.id = license.order_id;
  delete from public.seisen_reiya_sessions where license_id = license.id and expires_at <= now();
  insert into public.seisen_reiya_sessions (token_hash, license_id, device_hash, expires_at)
  values (p_token, license.id, p_device, now() + interval '30 minutes');
  return jsonb_build_object('profile_id', license.profile_id, 'display_name', license.display_name,
    'expires_at', license.expires_at, 'cloud_key_ciphertext', license.cloud_key_ciphertext,
    'plan', order_plan);
end;
$routine$;

revoke all on function public.seisen_reiya_activate(text, text, text, text) from public, anon, authenticated;
grant execute on function public.seisen_reiya_activate(text, text, text, text) to service_role;
commit;
