import type { NextRequest } from 'next/server';
import { verifyAdminSession } from './adminSession';
import { readCheckoutBuyer } from './clientSession';
import { TicketDatabase } from './db';

export const ticketDb = new TicketDatabase();

/** Who is asking, from the admin token or the signed customer cookies. Never trust a name, email or role in the request body. */
export function ticketUser(req: NextRequest) {
  const isAdmin = verifyAdminSession((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
  const { discord, email } = readCheckoutBuyer(req.headers.get('cookie'));
  // Tickets belong to an email, or to "discord:<id>" for Discord accounts without one.
  const owners = [email, discord && `discord:${discord.id}`].filter((o): o is string => Boolean(o));
  return { isAdmin, owners, name: email?.split('@')[0] || discord?.username || 'User' };
}

/** The ticket, if this visitor may see it. Someone else's ticket looks the same as a missing one. */
export async function accessibleTicket(req: NextRequest, ticketNumber: string) {
  const user = ticketUser(req);
  if (!user.isAdmin && !user.owners.length) return null;
  const ticket = await ticketDb.getTicket(ticketNumber);
  if (!ticket || !(user.isAdmin || user.owners.includes(String(ticket.user_email).toLowerCase()))) return null;
  return { ticket, user };
}

export const cleanText = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
