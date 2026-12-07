import { NextRequest, NextResponse } from 'next/server';
import { TicketDatabase } from '@/lib/server/db';
import { readDiscordAuth } from '@/lib/server/clientSession';

const db = new TicketDatabase();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json({ error: 'Email required' }, { status: 400 });
    }

    // Fetch Payments. Discord-only accounts (no email on the Discord profile) sign in as "discord:<id>";
    // those are matched by Discord ID and only for the logged-in Discord user, so nobody can read another's orders.
    const auth = readDiscordAuth(req.headers.get('cookie'));
    let payments: any[];
    if (email.startsWith('discord:')) {
      if (!auth || auth.id !== email.slice('discord:'.length)) {
        return NextResponse.json({ error: 'Discord login required' }, { status: 401 });
      }
      payments = await db.getUserPaymentsByDiscordId(auth.id);
    } else {
      payments = await db.getUserPayments(email);
      // Orders are no longer tied to a PayPal email, so also include the logged-in Discord user's orders.
      if (auth) {
        const seen = new Set(payments.map((p: any) => p.id ?? p.transaction_id));
        for (const p of await db.getUserPaymentsByDiscordId(auth.id)) {
          if (!seen.has(p.id ?? p.transaction_id)) payments.push(p);
        }
        payments.sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at)));
      }
    }

    // Calculate Stats
    const totalOrders = payments.length;
    const totalSpent = payments.reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0).toFixed(2);
    
    const latestPayment = payments[0];
    const activePlan = latestPayment ? latestPayment.tier : 'None';

    // Calculate subscription expiry from the most recent completed payment
    const TIER_DAYS: Record<string, number | null> = { weekly: 7, monthly: 30, quarterly: 90, semiannual: 180, annual: 365, lifetime: null };
    let subscription: { tier: string; expiresAt: string | null; daysRemaining: number | null } | null = null;

    const activePaid = payments.find((p: any) =>
      (p.payment_status === 'COMPLETED' || p.payment_status === 'paid') &&
      ['weekly', 'monthly', 'quarterly', 'semiannual', 'annual', 'lifetime'].includes((p.tier || '').toLowerCase())
    );

    if (activePaid) {
      const tier = (activePaid.tier || '').toLowerCase();
      const days = TIER_DAYS[tier] ?? null;
      const createdAt = new Date(activePaid.created_at);
      const expiresAt = days !== null ? new Date(createdAt.getTime() + days * 86400000) : null;
      const daysRemaining = expiresAt !== null
        ? Math.ceil((expiresAt.getTime() - Date.now()) / 86400000)
        : null;

      subscription = {
        tier,
        expiresAt: expiresAt?.toISOString() ?? null,
        daysRemaining,
      };
    }

    const accountStatus = subscription
      ? (subscription.daysRemaining === null || subscription.daysRemaining > 0 ? 'Active' : 'Expired')
      : 'No active plan';

    return NextResponse.json({
        success: true,
        data: {
            orders: payments.slice(0, 5),
            stats: { totalOrders, totalSpent, activePlan, accountStatus },
            subscription,
        }
    });

  } catch (error: any) {
    console.error('Client Data API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
