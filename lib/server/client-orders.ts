import { TicketDatabase } from './db';
import { readCheckoutBuyer } from './clientSession';

const db = new TicketDatabase();

/**
 * The signed-in customer and all their orders, newest first, or null when nobody is signed in.
 * Identity comes only from the signed cookies. Never look orders up by an email or ID sent in the request:
 * orders contain license keys.
 */
export async function signedInOrders(cookieHeader: string | null) {
  const { discord, email } = readCheckoutBuyer(cookieHeader);
  if (!discord && !email) return null;
  const [byEmail, byDiscord] = await Promise.all([
    email ? db.getUserPayments(email) : [],
    discord ? db.getUserPaymentsByDiscordId(discord.id) : [],
  ]);
  const orders = [...new Map([...byEmail, ...byDiscord].map(o => [o.transaction_id, o])).values()]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return { discord, email, orders };
}
