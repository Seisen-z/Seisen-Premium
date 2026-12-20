import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/server/db';
import { FREE_KEY_COOKIE, issueFreeKey } from '@/lib/server/free-key';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req: NextRequest) {
  const limit = rateLimit(`getkey:status:${getClientIp(req)}`, 120, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const id = req.cookies.get(FREE_KEY_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ active: false }, { headers });
  const { data } = await supabase.from('free_key_sessions').select('id,hours,need,done,key,extend_key').eq('id', id).maybeSingle();
  if (!data) return NextResponse.json({ active: false }, { headers });
  // The key is created when the last checkpoint counts; if that call failed, this retries it.
  const key = data.key || (data.done >= data.need ? await issueFreeKey(data) : null);
  return NextResponse.json({ active: true, hours: data.hours, need: data.need, done: data.done, key, extended: !!data.extend_key }, { headers });
}

// Clears the active session cookie when the user clicks "Get another key" or "Extend".
export async function DELETE(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const limit = rateLimit(`getkey:reset:${getClientIp(req)}`, 60, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const res = NextResponse.json({ ok: true }, { headers });
  res.cookies.set(FREE_KEY_COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/', maxAge: 0 });
  return res;
}
