import { NextRequest, NextResponse } from 'next/server';
import { isPaidStatus } from '@/lib/order-status';
import { signedInOrders } from '@/lib/server/client-orders';

export async function GET(req: NextRequest) {
  try {
    const client = await signedInOrders(req.headers.get('cookie'));
    if (!client) return NextResponse.json({ error: 'Log in to see your orders.' }, { status: 401 });
    const payments: any[] = client.orders;

    // Calculate Stats
    const totalOrders = payments.length;
    const totalSpent = payments.reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0).toFixed(2);
    
    const latestPayment = payments[0];
    const activePlan = latestPayment ? latestPayment.tier : 'None';

    // Calculate subscription expiry from the most recent completed payment
    const TIER_DAYS: Record<string, number | null> = { weekly: 7, monthly: 30, quarterly: 90, semiannual: 180, annual: 365, lifetime: null };
    let subscription: { tier: string; expiresAt: string | null; daysRemaining: number | null } | null = null;

    const activePaid = payments.find((p: any) =>
      isPaidStatus(p.payment_status) &&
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
    }, { headers: { 'Cache-Control': 'no-store' } });

  } catch (error: any) {
    console.error('Client Data API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
