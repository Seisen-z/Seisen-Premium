import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/server/db';
import { FREE_KEY_COOKIE, linkvertiseUrl, publicBase } from '@/lib/server/free-key';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };

// Hands out the Linkvertise link for the next checkpoint. Linkvertise returns the user to /getkey/cb/<token>.
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const limit = rateLimit(`getkey:next:${getClientIp(req)}`, 30, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const id = req.cookies.get(FREE_KEY_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Pick a key length first.' }, { status: 400, headers });
  const cp = crypto.randomBytes(16).toString('hex');
  const { data } = await supabase.from('free_key_sessions').update({ cp, cp_at: new Date().toISOString() }).eq('id', id).is('key', null).select('done,need').maybeSingle();
  if (!data || data.done >= data.need) return NextResponse.json({ error: 'No checkpoint left.' }, { status: 400, headers });
  const url = linkvertiseUrl(`${publicBase(req.nextUrl.origin)}/getkey/cb/${cp}`);
  if (!url) return NextResponse.json({ error: 'Checkpoints are not set up yet.' }, { status: 503, headers });
  return NextResponse.json({ url }, { headers });
}
