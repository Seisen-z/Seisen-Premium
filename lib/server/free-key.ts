import crypto from 'node:crypto';
import { supabase } from '@/lib/server/db';

// Free keys use their own Junkie provider and service, separate from the premium ones in .env.local.
const FREE_PROVIDER_ID = 1699;
const FREE_SERVICE_ID = 1117;

export const FREE_KEY_TIERS: Record<number, number> = { 8: 2, 12: 3, 24: 5 }; // key hours -> checkpoints needed
export const FREE_KEY_COOKIE = 'gk_sid';
export const MIN_CHECKPOINT_SECONDS = 15;
export const MAX_EXTEND_HOURS = 72; // caps total remaining time on one extended free key

export function publicBase(fallback: string) {
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(fallback)) return fallback.replace(/\/+$/, '');
  return (process.env.NEXT_PUBLIC_BASE_URL || fallback).replace(/\/+$/, '');
}

export function linkvertiseUrl(target: string) {
  const userId = process.env.LINKVERTISE_USER_ID?.trim();
  if (!userId) return null;
  return `https://link-to.net/${userId}/${Math.random() * 1000}/dynamic?r=${encodeURIComponent(Buffer.from(target).toString('base64'))}`;
}

// true = real completion, false = rejected, null = Linkvertise unreachable or not configured. Accepts plain "TRUE" or JSON { status: true }.
export async function linkvertiseHashValid(hash: string) {
  const token = process.env.LINKVERTISE_ANTI_BYPASS_TOKEN?.trim();
  if (!token) {
    console.error('[free-key] LINKVERTISE_ANTI_BYPASS_TOKEN is not set');
    return null;
  }
  try {
    const res = await fetch(`https://publisher.linkvertise.com/api/v1/anti_bypassing?token=${encodeURIComponent(token)}&hash=${encodeURIComponent(hash)}`, { method: 'POST', signal: AbortSignal.timeout(8000) });
    const raw = (await res.text()).trim();
    const upper = raw.toUpperCase();
    if (!res.ok) {
      console.error(`[free-key] Linkvertise verify HTTP ${res.status}: ${upper.slice(0, 60)}`);
      return null;
    }
    if (upper === 'WRONG_TOKEN') {
      console.error('[free-key] Linkvertise returned WRONG_TOKEN');
      return null;
    }
    if (upper === 'TRUE') return true;
    try {
      const json = JSON.parse(raw);
      if (json && typeof json === 'object') {
        const st = 'status' in json ? json.status : json.STATUS;
        if (st === true) return true;
        if (st === false) return false;
      }
    } catch {
      // Not JSON — fall through to log + false.
    }
    console.warn(`[free-key] Linkvertise verify response: ${upper.slice(0, 80)}`);
    return false;
  } catch (err) {
    console.error('[free-key] Linkvertise verify error:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

// Only keys from the free provider and service count, so a premium key can never be looked up or extended here.
export async function findFreeKey(keyValue: string) {
  const apiKey = process.env.JUNKIE_API_KEY;
  if (!apiKey) return null;
  const url = new URL('https://api.jnkie.com/api/v2/keys');
  url.searchParams.set('key', keyValue);
  url.searchParams.set('provider_id', String(FREE_PROVIDER_ID));
  url.searchParams.set('limit', '10');
  const res = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(8000) }).catch(err => {
    console.error('[free-key] Junkie find error:', err instanceof Error ? err.message : String(err));
    return null;
  });
  if (!res?.ok) {
    if (res) console.error(`[free-key] Junkie find HTTP ${res.status}`);
    return null;
  }
  const match = ((await res.json().catch(() => null))?.keys ?? []).find((k: any) =>
    k.key_value === keyValue && k.provider_id === FREE_PROVIDER_ID && k.service_id === FREE_SERVICE_ID && !k.is_invalidated);
  return match ? { id: match.id as number, expiresAt: (match.expires_at ?? null) as string | null } : null;
}

// Adds time to the end of the key's current time (or to now if it already ran out), capped at MAX_EXTEND_HOURS from now.
async function extendFreeKey(keyValue: string, minutes: number) {
  const key = await findFreeKey(keyValue);
  if (!key?.expiresAt) return false;
  const now = Date.now();
  const maxExpiry = now + MAX_EXTEND_HOURS * 3_600_000;
  const base = Math.max(now, new Date(key.expiresAt).getTime());
  const nextExpiry = Math.min(maxExpiry, base + minutes * 60_000);
  const res = await fetch(`https://api.jnkie.com/api/v2/keys/${key.id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${process.env.JUNKIE_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expires_at: new Date(nextExpiry).toISOString() }),
    signal: AbortSignal.timeout(10000),
  }).catch(err => {
    console.error('[free-key] Junkie extend error:', err instanceof Error ? err.message : String(err));
    return null;
  });
  if (!res?.ok) {
    if (res) console.error(`[free-key] Junkie extend HTTP ${res.status}`);
    return false;
  }
  return true;
}

// Safe to call again: the same session always asks Junkie with the same request id and stores the key once.
// The key lasts the share of its hours that the finished checkpoints unlocked (all of it once every checkpoint is done).
export async function issueFreeKey(session: { id: string; hours: number; need: number; done: number }) {
  const existing = await supabase.from('free_key_sessions').select('key,extend_key').eq('id', session.id).maybeSingle();
  if (existing.data?.key) return existing.data.key as string;
  const minutes = Math.round(session.hours * 60 * Math.min(session.done, session.need) / session.need);
  const extend = existing.data?.extend_key as string | null | undefined;
  if (extend) {
    // Whoever stores the key first does the extension, so the time is never added twice; a failed extension frees it for the next try.
    const { data: won } = await supabase.from('free_key_sessions').update({ key: extend }).eq('id', session.id).is('key', null).select('id').maybeSingle();
    if (!won) return null;
    if (await extendFreeKey(extend, minutes)) return extend;
    await supabase.from('free_key_sessions').update({ key: null }).eq('id', session.id);
    return null;
  }
  const apiKey = process.env.JUNKIE_API_KEY;
  if (!apiKey) return null;
  const hex = crypto.createHash('sha256').update(`free-key:${session.id}`).digest('hex');
  const res = await fetch('https://api.jnkie.com/api/v2/keys', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider_id: FREE_PROVIDER_ID,
      service_id: FREE_SERVICE_ID,
      request_id: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`,
      validity_minutes: minutes,
      key_name: 'web-free',
      hwid_limit: 1,
    }),
    signal: AbortSignal.timeout(10000),
  }).catch(err => {
    console.error('[free-key] Junkie create error:', err instanceof Error ? err.message : String(err));
    return null;
  });
  if (res && !res.ok) console.error(`[free-key] Junkie create HTTP ${res.status}`);
  const key = res && res.ok ? (await res.json().catch(() => null))?.key?.key_value : null;
  if (!key) return null;
  await supabase.from('free_key_sessions').update({ key }).eq('id', session.id).is('key', null);
  return key as string;
}
