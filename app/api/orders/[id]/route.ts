import { NextRequest, NextResponse } from 'next/server';
import { signedInOrders } from '@/lib/server/client-orders';

/** One order, including its keys, for the signed-in customer who owns it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const client = await signedInOrders(request.headers.get('cookie'));
    if (!client) return NextResponse.json({ success: false, error: 'Log in to see your order.' }, { status: 401 });

    const order = client.orders.find(o => o.transaction_id === id);
    if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: order }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching order:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
