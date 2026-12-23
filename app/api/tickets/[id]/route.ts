import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/server/rate-limit';
import { accessibleTicket, cleanText, ticketDb } from '@/lib/server/ticket-access';

type Context = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
function failed(error: unknown) {
  console.error('Ticket Error:', error);
  return NextResponse.json({ error: 'Something went wrong. Try again later.' }, { status: 500 });
}

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const access = await accessibleTicket(req, (await params).id);
    if (!access) return notFound();
    const replies = await ticketDb.getReplies(access.ticket.ticket_number);
    return NextResponse.json({ success: true, ticket: access.ticket, replies }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failed(error); }
}

/** Adds a reply. Whether it shows as staff depends on the admin login, not on anything in the request. */
export async function POST(req: NextRequest, { params }: Context) {
  try {
    const access = await accessibleTicket(req, (await params).id);
    if (!access) return notFound();
    const { isAdmin, name } = access.user;
    if (!isAdmin) {
      const limit = rateLimit(`tickets:reply:${getClientIp(req)}`, 30, 60 * 60 * 1000);
      if (!limit.allowed) return rateLimitResponse(limit);
    }
    const message = cleanText((await req.json()).message, 5000);
    if (!message) return NextResponse.json({ error: 'Message required' }, { status: 400 });

    const number = access.ticket.ticket_number;
    const replyId = await ticketDb.addReply(number, {
      authorType: isAdmin ? 'admin' : 'user', authorName: isAdmin ? 'Support Team' : name, message,
    });
    if (!isAdmin) await ticketDb.updateStatus(number, 'open');
    return NextResponse.json({ success: true, replyId });
  } catch (error) { return failed(error); }
}

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const access = await accessibleTicket(req, (await params).id);
    if (!access) return notFound();
    if ((await req.json()).action !== 'mark_read') return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    if (access.ticket.status === 'replied') await ticketDb.updateStatus(access.ticket.ticket_number, 'open');
    return NextResponse.json({ success: true });
  } catch (error) { return failed(error); }
}
