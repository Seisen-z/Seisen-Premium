import { NextRequest, NextResponse } from 'next/server';
import { readCheckoutBuyer } from '@/lib/server/clientSession';

/** Lets the checkout page know whether the buyer may pay yet (Discord login + verified email). */
export async function GET(req: NextRequest) {
  const { discord, email } = readCheckoutBuyer(req.headers.get('cookie'));
  return NextResponse.json(
    { loggedIn: Boolean(discord?.id), emailVerified: Boolean(email), email: email ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
