import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/server/db';
import { issueFreeKey, linkvertiseHashValid, MIN_CHECKPOINT_SECONDS, publicBase } from '@/lib/server/free-key';
import { getClientIp, rateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

// Linkvertise sends the user here after a checkpoint with ?hash=...; the hash is verified before it counts.
export async function GET(req: NextRequest, { params }: { params: Promise<{ cp: string }> }) {
  const { cp } = await params;
  const back = (result: string) => NextResponse.redirect(`${publicBase(req.nextUrl.origin)}/getkey?r=${result}`);
  const hash = (req.nextUrl.searchParams.get('hash') || '').trim();
  if (!/^[a-f0-9]{32}$/.test(cp) || !/^[A-Za-z0-9_-]{8,128}$/.test(hash)) {
    console.warn(`[free-key] cb bad format: cpOk=${/^[a-f0-9]{32}$/.test(cp)} hashLen=${hash.length} host=${req.headers.get('host')} keys=${[...req.nextUrl.searchParams.keys()].join(',')}`);
    return back('invalid');
  }
  if (!rateLimit(`getkey:cb:${getClientIp(req)}`, 30, 3600_000).allowed) return back('busy');
  const { data: pending } = await supabase.from('free_key_sessions').select('cp_at').eq('cp', cp).maybeSingle();
  if (!pending) {
    console.warn('[free-key] cb cp not found in free_key_sessions');
    return back('invalid');
  }
  // Checked before Linkvertise so a too-early return does not use up the hash.
  if (Date.now() - new Date(pending.cp_at).getTime() < MIN_CHECKPOINT_SECONDS * 1000) return back('fast');
  const valid = await linkvertiseHashValid(hash);
  if (valid === null) return back('error');
  if (!valid) {
    console.warn(`[free-key] cb Linkvertise returned false (hashLen=${hash.length})`);
    return back('invalid');
  }
  const { data: counted } = await supabase.rpc('free_key_checkpoint', { p_cp: cp, p_hash: hash });
  if (counted?.status === 'used') return back('used');
  if (counted?.status !== 'ok') {
    console.warn(`[free-key] cb rpc status=${counted?.status ?? 'null'}`);
    return back('invalid');
  }
  if (counted.done >= counted.need) await issueFreeKey(counted);
  return back('ok');
}
