import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';
import { cleanText, ticketDb, ticketUser } from '@/lib/server/ticket-access';

/** Opens a ticket for the signed-in customer. An admin can open one for any customer's email. */
export async function POST(req: NextRequest) {
  const { isAdmin, owners, name } = ticketUser(req);
  if (!isAdmin && !owners.length) return NextResponse.json({ error: 'Log in to open a ticket.' }, { status: 401 });
  if (!isAdmin) {
    const limit = rateLimit(`tickets:create:${getClientIp(req)}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);
  }
  try {
    const body = await req.json();
    const subject = cleanText(body.subject, 200);
    const message = cleanText(body.message, 5000);
    const userEmail = isAdmin ? cleanText(body.email, 254) : owners[0];
    if (!subject || !message || !userEmail) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    const ticket = await ticketDb.createTicket({
      subject, userEmail, description: message,
      userName: isAdmin ? userEmail.split('@')[0] : name,
      category: cleanText(body.category, 50) || 'general',
    });
    return NextResponse.json({ success: true, ticket });
  } catch (error) {
    console.error('Create Ticket Error:', error);
    return NextResponse.json({ error: 'Could not create the ticket. Try again later.' }, { status: 500 });
  }
}

/** The signed-in customer's own tickets. */
export async function GET(req: NextRequest) {
  const { owners } = ticketUser(req);
  if (!owners.length) return NextResponse.json({ error: 'Log in to see your tickets.' }, { status: 401 });
  const tickets = (await Promise.all(owners.map(o => ticketDb.getTicketsByEmail(o)))).flat()
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return NextResponse.json({ success: true, tickets }, { headers: { 'Cache-Control': 'no-store' } });
}
