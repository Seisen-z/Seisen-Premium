import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/server/db';
import { FREE_KEY_COOKIE, issueFreeKey } from '@/lib/server/free-key';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };

// Takes the time unlocked so far instead of finishing every checkpoint. Only verified checkpoints count.
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const limit = rateLimit(`getkey:claim:${getClientIp(req)}`, 20, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const id = req.cookies.get(FREE_KEY_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Nothing to claim yet.' }, { status: 400, headers });
  // Clearing the pending checkpoint makes a checkpoint that is still open count for nothing.
  const { data } = await supabase.from('free_key_sessions').update({ cp: null, cp_at: null }).eq('id', id).is('key', null).gte('done', 1).select('id,hours,need,done,extend_key').maybeSingle();
  if (!data) return NextResponse.json({ error: 'Finish a checkpoint first.' }, { status: 400, headers });
  const key = await issueFreeKey(data);
  if (!key) return NextResponse.json({ error: 'Could not create the key. Please try again.' }, { status: 503, headers });
  return NextResponse.json({ hours: data.hours, need: data.need, done: data.done, key, extended: !!data.extend_key }, { headers });
}
