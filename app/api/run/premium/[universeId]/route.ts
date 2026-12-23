import { NextRequest } from 'next/server';
import { supabase } from '@/lib/server/db';
import { createJunkieFromEnv } from '@/lib/server/junkie';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';

const refuse = (message: string, status: number) => new Response(`-- ${message}`, {
  status,
  headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' },
});

async function getGamelistUrls(listUrl: string): Promise<Record<string, string>> {
  const res = await fetch(listUrl, { next: { revalidate: 300 } });
  const text = await res.text();
  const urls: Record<string, string> = {};
  const regex = /\["(\d+)"\]\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    urls[m[1]] = m[2];
  }
  return urls;
}

/** Needs an active premium key, sent as the X-Script-Key header or ?key=. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ universeId: string }> }
) {
  const { universeId } = await params;

  const limit = rateLimit(`run:premium:${getClientIp(req)}`, 30, 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit);

  const key = (req.headers.get('x-script-key') ?? req.nextUrl.searchParams.get('key') ?? '').trim();
  if (!key || key.length > 200) return refuse('A premium key is required.', 401);
  try {
    if (!await createJunkieFromEnv().isActivePremiumKey(key)) {
      return refuse('This key is not an active premium key.', 403);
    }
  } catch (error) {
    console.error('[run/premium] key check failed:', error);
    return refuse('Could not check your key. Try again later.', 503);
  }

  // Fetch gamelist config from Supabase (falls back to default)
  let premiumUrl = 'https://raw.githubusercontent.com/Ken-884/roblox/refs/heads/main/premium/gamelist.lua';
  try {
    const { data: config } = await supabase.from('github_config').select('premium_url').single();
    if (config?.premium_url) premiumUrl = config.premium_url;
  } catch {}

  const urls = await getGamelistUrls(premiumUrl);
  const scriptUrl = urls[universeId];

  if (!scriptUrl) {
    return new Response('-- Script not found for this game.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  // Fetch script content + log execution in parallel
  const [scriptRes] = await Promise.all([
    fetch(scriptUrl, { cache: 'no-store' }),
    supabase.from('script_execution_log').insert({
      universe_id: universeId,
      script_type: 'premium',
    }).then(({ error }) => {
      if (error) console.warn('Execution log insert error:', error.message);
    }),
  ]);

  if (!scriptRes.ok) {
    return new Response('-- Failed to fetch script.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  const content = await scriptRes.text();
  return new Response(content, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
