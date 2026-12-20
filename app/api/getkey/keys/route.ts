import { NextRequest, NextResponse } from 'next/server';
import { findFreeKey } from '@/lib/server/free-key';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };

// Looks up the keys saved in the visitor's browser. Keys that no longer exist are left out; an expiry of null means unknown.
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  const limit = rateLimit(`getkey:keys:${getClientIp(req)}`, 60, 3600_000);
  if (!limit.allowed) return rateLimitResponse(limit);
  const body = await req.json().catch(() => null);
  const keys: string[] = Array.isArray(body?.keys) ? body.keys.filter((k: unknown) => typeof k === 'string' && k.length <= 128).slice(0, 10) : [];
  const found = await Promise.all(keys.map(async key => ({ key, info: await findFreeKey(key) })));
  return NextResponse.json({ keys: found.filter(k => k.info).map(k => ({ key: k.key, expiresAt: k.info!.expiresAt })) }, { headers });
}
