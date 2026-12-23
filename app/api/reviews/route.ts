import { NextRequest, NextResponse } from 'next/server';
import { isPaidStatus } from '@/lib/order-status';
import { supabase } from '@/lib/server/db';
import { signedInOrders } from '@/lib/server/client-orders';

/** Saves a review. Reviews are shown publicly, so only a signed-in customer with a paid order can post, once. */
export async function POST(req: NextRequest) {
  try {
    const { display_name, rating, content } = await req.json();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Choose a rating from 1 to 5.' }, { status: 400 });
    }

    // The account comes from the signed session cookies, never from the request body.
    const client = await signedInOrders(req.headers.get('cookie'));
    if (!client) return NextResponse.json({ error: 'Log in to leave a review.' }, { status: 401 });
    const { discord, email, orders } = client;
    if (!orders.some(o => isPaidStatus(o.payment_status))) {
      return NextResponse.json({ error: 'Only customers with a paid order can leave a review.' }, { status: 403 });
    }

    const account = email || `discord:${discord!.id}`;
    const { data: existing, error: lookupError } = await supabase.from('reviews').select('id').eq('email', account).limit(1);
    if (lookupError) throw lookupError;
    if (existing.length) return NextResponse.json({ error: 'You have already left a review.' }, { status: 409 });

    const text = (value: unknown, max: number) => (typeof value === 'string' && value.trim().slice(0, max)) || null;
    const { error } = await supabase.from('reviews').insert([{
      email: account, display_name: text(display_name, 80), rating, content: text(content, 500),
    }]);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Review route error:', error);
    return NextResponse.json({ error: 'Could not save your review. Try again later.' }, { status: 500 });
  }
}
