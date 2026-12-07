import { NextRequest, NextResponse } from 'next/server';
import { DISCORD_AUTH_COOKIE, ROBUX_ORDER_COOKIE, VERIFIED_CLIENT_EMAIL_COOKIE } from '@/lib/server/clientSession';

// The signed auth cookie is httpOnly, so the browser can't clear it itself.
export async function POST(req: NextRequest) {
  const res = NextResponse.json({ success: true });
  // Checkout only disconnects Discord (?keepEmail=1) and must not undo the buyer's verified email.
  if (req.nextUrl.searchParams.get('keepEmail') !== '1') res.cookies.delete(VERIFIED_CLIENT_EMAIL_COOKIE);
  res.cookies.delete(DISCORD_AUTH_COOKIE);
  res.cookies.delete(ROBUX_ORDER_COOKIE);
  res.cookies.delete('discord_session');
  return res;
}
