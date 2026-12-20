import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/server/db';
import { findFreeKey, FREE_KEY_COOKIE, FREE_KEY_TIERS } from '@/lib/server/free-key';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const limit = rateLimit(`getkey:start:${getClientIp(req)}`, 10, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const body = await req.json().catch(() => null);
  const hours = Number(body?.hours);
  const need = FREE_KEY_TIERS[hours];
  if (!need) return NextResponse.json({ error: 'Pick a key length.' }, { status: 400, headers });
  // Extending needs a free key that exists, is not disabled and has an expiry; the choice is checked now so the user finds out before the checkpoints.
  const extendKey = typeof body?.extendKey === 'string' && body.extendKey.length <= 128 ? body.extendKey : null;
  if (extendKey) {
    const found = await findFreeKey(extendKey);
    if (!found?.expiresAt) return NextResponse.json({ error: 'That key cannot be extended.' }, { status: 400, headers });
  }
  const { data, error } = await supabase.from('free_key_sessions').insert({ hours, need, extend_key: extendKey }).select('id').single();
  if (error || !data) return NextResponse.json({ error: 'Could not start. Please try again shortly.' }, { status: 503, headers });
  const res = NextResponse.json({ hours, need, done: 0, extended: !!extendKey }, { headers });
  res.cookies.set(FREE_KEY_COOKIE, data.id, { httpOnly: true, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/', maxAge: 86400 });
  return res;
}
