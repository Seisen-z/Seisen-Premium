import { NextRequest, NextResponse } from 'next/server';
import { TicketDatabase } from '@/lib/server/db';
import { signedInOrders } from '@/lib/server/client-orders';

/** Saves which games an order is for. Only the signed-in customer who owns the order can change it. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const client = await signedInOrders(request.headers.get('cookie'));
    if (!client) return NextResponse.json({ success: false, error: 'Log in to change your order.' }, { status: 401 });
    if (!client.orders.some(o => o.transaction_id === id)) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const { games } = await request.json();
    if (!Array.isArray(games) || !games.length || games.length > 100 || !games.every(g => typeof g === 'string' && g.length <= 100)) {
      return NextResponse.json({ success: false, error: 'At least one game must be selected' }, { status: 400 });
    }
    if (!await new TicketDatabase().updateGameSelection(id, games)) {
      return NextResponse.json({ success: false, error: 'Failed to save game selection' }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving game selection:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
