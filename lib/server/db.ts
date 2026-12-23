import { createClient, SupabaseClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { isPaidStatus } from '@/lib/order-status';

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'public-anon-key-placeholder';

if (!process.env.SUPABASE_URL || (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_ANON_KEY)) {
  console.warn('⚠️ Supabase credentials not found in environment variables. Using placeholder client; database requests will fail until env vars are set.');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

export class TicketDatabase {
  private client: SupabaseClient;
  private readonly premiumTiers = ['weekly', 'monthly', 'quarterly', 'semiannual', 'annual', 'annual_weekly', 'lifetime'];

  constructor() {
    this.client = supabase;
  }

  generateTicketNumber() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 6);
    return `TKT-${timestamp}-${random}`.toUpperCase();
  }

  async createTicket(ticketData: any) {
    const ticketNumber = this.generateTicketNumber();
    const { data, error } = await this.client
      .from('tickets')
      .insert([{
        ticket_number: ticketNumber,
        user_name: ticketData.userName,
        user_email: ticketData.userEmail,
        category: ticketData.category,
        subject: ticketData.subject,
        description: ticketData.description,
        status: 'open',
        updated_at: new Date().toISOString()
      }])
      .select();

    if (error) {
      console.error('Error creating ticket in Supabase:', error);
      throw error;
    }
    return { id: data[0].id, ticketNumber };
  }

  async getTicket(ticketNumber: string) {
    const cleanNumber = ticketNumber ? ticketNumber.trim() : '';
    const { data, error } = await this.client
      .from('tickets')
      .select('*')
      .eq('ticket_number', cleanNumber)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching ticket:', error);
    }
    return data;
  }

  async getAllTickets() {
    const { data, error } = await this.client
      .from('tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching all tickets:', error);
      return [];
    }
    return data;
  }

  async getTicketsByEmail(email: string) {
    const { data, error } = await this.client
      .from('tickets')
      .select('*')
      .ilike('user_email', email.replace(/[\\%_]/g, '\\$&'))
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching tickets by email:', error);
      return [];
    }
    return data.filter((t: any) => t.user_email?.toLowerCase() === email.toLowerCase());
  }

  async addReply(ticketId: string | number, replyData: any) {
    let ticketNumber = ticketId;
    
    if (!isNaN(Number(ticketId))) {
      const { data: ticket } = await this.client
        .from('tickets')
        .select('ticket_number')
        .eq('id', ticketId)
        .single();
      if (ticket) ticketNumber = ticket.ticket_number;
    }

    const { data, error } = await this.client
      .from('ticket_replies')
      .insert([{
        ticket_id: ticketNumber,
        author_type: replyData.authorType,
        author_name: replyData.authorName,
        message: replyData.message
      }])
      .select();

    if (error) {
      console.error('Error adding reply to Supabase:', error);
      throw error;
    }

    await this.client
      .from('tickets')
      .update({ updated_at: new Date().toISOString() })
      .eq('ticket_number', ticketNumber);

    return data[0].id;
  }

  async getReplies(ticketNumber: string) {
    const { data, error } = await this.client
      .from('ticket_replies')
      .select('*')
      .eq('ticket_id', ticketNumber)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching replies:', error);
      return [];
    }
    return data;
  }

  async transactionExists(transactionId: string) {
    const { data, error } = await this.client
      .from('payments')
      .select('transaction_id')
      .eq('transaction_id', transactionId)
      .single();
    
    if (error && error.code !== 'PGRST116') {
      console.error('Error checking transaction:', error);
    }
    return !!data;
  }
  
  async savePayment(paymentData: any) {
    const { data, error } = await this.client
      .from('payments')
      .insert([{
        transaction_id: paymentData.transactionId,
        payer_email: paymentData.payerEmail,
        payer_id: paymentData.payerId || null,
        roblox_username: paymentData.robloxUsername || null,
        roblox_uaid: paymentData.robloxUaid || null,
        tier: paymentData.tier,
        amount: paymentData.amount,
        currency: paymentData.currency,
        payment_status: paymentData.status,
        generated_keys: paymentData.keys ? JSON.stringify(paymentData.keys) : null,
        discord_id: paymentData.discordId || null,
        discord_tag: paymentData.discordTag || null,
        discord_avatar: paymentData.discordAvatar || null,
        updated_at: new Date().toISOString()
      }])
      .select();

    if (error) {
      console.error('Error saving payment to Supabase:', error);
      throw error;
    }

    if (paymentData.keys && paymentData.keys.length > 0) {
      await this.saveKeys(paymentData.transactionId, paymentData.keys);
    }

    return data[0].id;
  }

  async saveKeys(transactionId: string, keys: string[]) {
    if (keys.length === 0) return;

    const rows = keys.map(key => ({
      transaction_id: transactionId,
      key_value: key,
      status: 'active'
    }));

    const { error } = await this.client.from('license_keys').insert(rows);

    if (error) console.error('Error saving keys:', error);
    else console.log(`Saved ${keys.length} keys`);
  }
  
  async updatePaymentKeys(transactionId: string, keys: string[], status: string = 'completed') {
    await this.client
      .from('payments')
      .update({
        generated_keys: JSON.stringify(keys),
        payment_status: status,
        updated_at: new Date().toISOString()
      })
      .eq('transaction_id', transactionId);

    await this.saveKeys(transactionId, keys);
  }

  async updateRobloxPurchase(transactionId: string, uaid: number) {
    const { error } = await this.client
      .from('payments')
      .update({ 
        roblox_uaid: uaid,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('transaction_id', transactionId);

    if (error) {
      console.error('Error updating roblox purchase:', error);
      return false;
    }
    return true;
  }

  async updateGameSelection(transactionId: string, games: string[]) {
    const { error } = await this.client
      .from('payments')
      .update({
        game_selection: games,
        updated_at: new Date().toISOString()
      })
      .eq('transaction_id', transactionId);

    if (error) {
      console.error('Error updating game selection:', error);
      return false;
    }
    return true;
  }
  
  // The Discord account that first claimed a purchase for this Roblox account. A Roblox account is locked to it.
  async getRobloxLinkedDiscordId(robloxUserId: number): Promise<string | null> {
    const { data, error } = await this.client
      .from('payments')
      .select('discord_id')
      .eq('payer_id', `ROBLOX_${robloxUserId}`)
      .not('discord_id', 'is', null)
      .order('created_at', { ascending: true })
      .limit(1);
    if (error) {
      // Fail closed: if we can't tell who owns this Roblox account, don't let a claim through
      console.error('Error reading Roblox link:', error);
      throw error;
    }
    return data?.[0]?.discord_id ?? null;
  }

  async getPayment(transactionId: string) {
    const { data: payment, error } = await this.client
      .from('payments')
      .select('*, license_keys(key_value)')
      .eq('transaction_id', transactionId)
      .single();

    if (error && error.code !== 'PGRST116') console.error('Error fetching payment:', error);

    if (payment) {
        if (payment.license_keys?.length) {
            payment.generated_keys = payment.license_keys.map((k: any) => k.key_value);
        } else if (typeof payment.generated_keys === 'string') {
            try { payment.generated_keys = JSON.parse(payment.generated_keys); } catch {}
        }
    }
    return payment;
  }
  
  async getAllPayments() {
    const { data, error } = await this.client
      .from('payments')
      .select('*, license_keys(key_value)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching all payments:', error);
      return [];
    }
    
    return data.map((payment: any) => {
        if (payment.license_keys?.length) {
            payment.generated_keys = payment.license_keys.map((k: any) => k.key_value);
        } else if (typeof payment.generated_keys === 'string') {
            try { payment.generated_keys = JSON.parse(payment.generated_keys); } catch { payment.generated_keys = [payment.generated_keys]; }
        }
        return payment;
    });
  }

  /** Matches the email in any letter case: older orders kept the capitals the buyer typed. */
  async getUserPayments(email: string) {
    const { data, error } = await this.client
      .from('payments')
      .select('*, license_keys(key_value)')
      .ilike('payer_email', email.replace(/[\\%_]/g, '\\$&'))
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user payments:', error);
      return [];
    }

    return data.filter((p: any) => p.payer_email?.toLowerCase() === email.toLowerCase()).map((payment: any) => {
        if (payment.license_keys?.length) {
            payment.generated_keys = payment.license_keys.map((k: any) => k.key_value);
        } else if (typeof payment.generated_keys === 'string') {
            try { payment.generated_keys = JSON.parse(payment.generated_keys); } catch { payment.generated_keys = [payment.generated_keys]; }
        }
        return payment;
    });
  }

  async getUserPaymentsByDiscordId(discordId: string) {
    const { data, error } = await this.client
      .from('payments')
      .select('*, license_keys(key_value)')
      .eq('discord_id', discordId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching payments by discord_id:', error);
      return [];
    }

    return data.map((payment: any) => {
      if (payment.license_keys?.length) {
        payment.generated_keys = payment.license_keys.map((k: any) => k.key_value);
      } else if (typeof payment.generated_keys === 'string') {
        try { payment.generated_keys = JSON.parse(payment.generated_keys); } catch { payment.generated_keys = [payment.generated_keys]; }
      }
      return payment;
    });
  }

  async getPurchaseCount() {
    const { count, error } = await this.client
      .from('payments')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error('Error fetching purchase count:', error);
      return 0;
    }
    return count || 0;
  }

  private normalizeTier(tier: string) {
    const normalized = (tier || '').toLowerCase();
    return this.premiumTiers.includes(normalized) ? normalized : null;
  }

  private readonly paymentMethods = ['robux', 'paypal'];

  private normalizeMethod(method: string) {
    const m = (method || '').toLowerCase();
    return this.paymentMethods.includes(m) ? m : null;
  }

  async getPaymentMethodStocks(): Promise<Record<string, Record<string, number>>> {
    const { data, error } = await this.client
      .from('premium_stock')
      .select('tier, payment_method, stock')
      .in('payment_method', this.paymentMethods);

    const result: Record<string, Record<string, number>> = {};

    for (const tier of this.premiumTiers) {
      result[tier] = { robux: 0, paypal: 0 };
    }

    if (error) {
      console.error('Error fetching payment method stocks:', error);
      return result;
    }

    for (const row of data || []) {
      if (result[row.tier] && this.paymentMethods.includes(row.payment_method)) {
        result[row.tier][row.payment_method] = Number(row.stock || 0);
      }
    }

    const existing = new Set((data || []).map((r: any) => `${r.tier}:${r.payment_method}`));
    const missing: { tier: string; payment_method: string; stock: number }[] = [];
    for (const tier of this.premiumTiers) {
      for (const method of this.paymentMethods) {
        if (!existing.has(`${tier}:${method}`)) {
          missing.push({ tier, payment_method: method, stock: 100 });
        }
      }
    }
    if (missing.length > 0) {
      await this.client.from('premium_stock').insert(missing);
      for (const row of missing) {
        if (result[row.tier]) result[row.tier][row.payment_method] = row.stock;
      }
    }

    return result;
  }

  async setPaymentMethodStock(tier: string, method: string, stock: number) {
    const normalizedTier = this.normalizeTier(tier);
    const normalizedMethod = this.normalizeMethod(method);

    if (!normalizedTier) throw new Error('Invalid tier');
    if (!normalizedMethod) throw new Error('Invalid payment method');

    const safeStock = Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0;
    const now = new Date().toISOString();

    const { error } = await this.client
      .from('premium_stock')
      .upsert(
        [{ tier: normalizedTier, payment_method: normalizedMethod, stock: safeStock, updated_at: now }],
        { onConflict: 'tier,payment_method' }
      );

    if (error) {
      console.error('Error setting payment method stock:', error);
      throw error;
    }

    return { tier: normalizedTier, payment_method: normalizedMethod, stock: safeStock };
  }

  async decrementPaymentMethodStock(tier: string, method: string, skipNotify = false): Promise<boolean> {
    const normalizedTier = this.normalizeTier(tier);
    const normalizedMethod = this.normalizeMethod(method);
    if (!normalizedTier || !normalizedMethod) return false;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: current, error: readError } = await this.client
        .from('premium_stock')
        .select('stock')
        .eq('tier', normalizedTier)
        .eq('payment_method', normalizedMethod)
        .single();

      if (readError) {
        console.error('Error reading method stock before decrement:', readError);
        return false;
      }

      const currentStock = Number(current?.stock || 0);
      if (currentStock <= 0) return false;

      const now = new Date().toISOString();

      // Optimistic lock: only update if the stock hasn't changed since we read it
      const { data: updated, error: updateError } = await this.client
        .from('premium_stock')
        .update({ stock: currentStock - 1, updated_at: now })
        .eq('tier', normalizedTier)
        .eq('payment_method', normalizedMethod)
        .eq('stock', currentStock)
        .select('tier')
        .maybeSingle();

      if (updateError) {
        console.error('Error decrementing method stock:', updateError);
        return false;
      }

      if (updated) {
        if (!skipNotify) void this.notifyDiscordBotOfStockChange();
        return true;
      }
    }

    return false;
  }

  async getVisitorStats() {
    const { data, error } = await this.client.from('visitors').select('visit_count');
    if (error) return { totalVisits: 0, uniqueVisitors: 0 };
    
    const totalVisits = data.reduce((sum: number, v: any) => sum + v.visit_count, 0);
    return {
        totalVisits,
        uniqueVisitors: 0,
        lastUpdated: new Date().toISOString()
    };
  }

  async validateAdminPassword(previewPassword: string): Promise<boolean> {
    if (!previewPassword) return false;

    try {
        const { data, error } = await this.client
            .from('admin_credentials')
            .select('id, password')
            .single();

        if (!error && data?.password) {
            const stored: string = data.password;
            const isHashed = /^\$2[aby]\$/.test(stored);

            if (isHashed) {
                return await bcrypt.compare(previewPassword, stored);
            }

            // Legacy plaintext row — validate against it, then transparently
            // upgrade it to a hash so it's never compared in plaintext again.
            if (previewPassword === stored) {
                const hashed = await bcrypt.hash(previewPassword, 12);
                await this.client.from('admin_credentials').update({ password: hashed }).eq('id', data.id);
                return true;
            }
            return false;
        }
    } catch (e: any) {
        console.error('⚠️ Admin Auth Exception:', e.message);
    }

    return previewPassword === process.env.ADMIN_PASSWORD;
  }

  async recordVisit(ipAddress: string, userAgent: string) {
    const GLOBAL_ID = '0.0.0.0'; 

    const { data: existing } = await this.client
        .from('visitors')
        .select('*')
        .eq('ip', GLOBAL_ID)
        .single();
    
    if (existing) {
        await this.client
            .from('visitors')
            .update({
                last_visit: new Date().toISOString(),
                visit_count: existing.visit_count + 1,
                user_agent: 'Global Counter'
            })
            .eq('ip', GLOBAL_ID);
    } else {
        await this.client
            .from('visitors')
            .insert([{
                ip: GLOBAL_ID,
                user_agent: 'Global Counter',
                visit_count: 1
            }]);
    }
    
    return await this.getVisitorStats();
  }

  async updateStatus(ticketId: string | number, status: string) {
    const query = !isNaN(Number(ticketId))
        ? this.client.from('tickets').update({ status, updated_at: new Date().toISOString() }).eq('id', ticketId)
        : this.client.from('tickets').update({ status, updated_at: new Date().toISOString() }).eq('ticket_number', ticketId);
        
    const { error } = await query;
    if (error) {
      console.error('Error updating ticket status:', error);
      throw error;
    }
  }

  async deletePayment(transactionId: string) {
    const { error } = await this.client
        .from('payments')
        .delete()
        .eq('transaction_id', transactionId);

    if (error) {
        console.error('Error deleting payment:', error);
        throw error;
    }
  }

  async deleteTicket(ticketNumber: string) {
    const { error } = await this.client
        .from('tickets')
        .delete()
        .eq('ticket_number', ticketNumber);

    if (error) {
        console.error('Error deleting ticket:', error);
        throw error;
    }
  }

  async checkUserExists(email: string) {
    return (await this.getUserPayments(email)).some((p: any) => isPaidStatus(p.payment_status));
  }

  async createVerificationCode(email: string, code: string) {
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const { error } = await this.client
        .from('verification_codes')
        .upsert({
            email,
            code,
            expires_at: expiresAt
        }, { onConflict: 'email' });

    if (error) {
        console.error('Error creating verification code:', error);
        throw error;
    }
    return true;
  }

  async verifyCode(email: string, code: string) {
    const { data, error } = await this.client
        .from('verification_codes')
        .select('*')
        .eq('email', email)
        .single();

    if (error || !data) {
        return { success: false, error: 'Code not found' };
    }

    if (new Date(data.expires_at) < new Date()) {
        return { success: false, error: 'Code expired' };
    }

    if (data.code !== code) {
        return { success: false, error: 'Invalid code' };
    }

    const { data: consumed, error: consumeError } = await this.client
      .from('verification_codes')
      .delete()
      .eq('email', email)
      .eq('code', code)
      .eq('expires_at', data.expires_at)
      .gt('expires_at', new Date().toISOString())
      .select('email')
      .maybeSingle();

    if (consumeError || !consumed) return { success: false, error: 'Code expired or already used' };

    return { success: true };
  }

  async getGitHubConfig() {
    const { data, error } = await this.client
        .from('github_config')
        .select('*')
        .single();

    if (error && error.code !== 'PGRST116') {
        console.error('Error fetching GitHub config:', error);
        return null;
    }

    return data || {
        free_url: 'https://raw.githubusercontent.com/Ken-884/roblox/refs/heads/main/gamelist.lua',
        premium_url: 'https://raw.githubusercontent.com/Ken-884/roblox/refs/heads/main/premium/gamelist.lua',
        discontinued_url: 'https://raw.githubusercontent.com/Ken-884/roblox/refs/heads/main/discontinued.lua'
    };
  }

  async setGitHubConfig(free_url: string, premium_url: string, discontinued_url: string) {
    const { data, error } = await this.client
        .from('github_config')
        .upsert({
            id: 1,
            free_url,
            premium_url,
            discontinued_url,
            updated_at: new Date().toISOString()
        }, { onConflict: 'id' })
        .select()
        .single();

    if (error) {
        console.error('Error setting GitHub config:', error);
        throw error;
    }

    return data;
  }

  async notifyDiscordBotOfStockChange() {
    const botApiUrl = process.env.DISCORD_BOT_API_URL;
    const secret = process.env.VERIFICATION_INTERNAL_SECRET;

    if (!botApiUrl || !secret) {
      console.warn('⚠️ Discord bot notification skipped: DISCORD_BOT_API_URL or VERIFICATION_INTERNAL_SECRET not set');
      return;
    }

    try {
      const methodStocks = await this.getPaymentMethodStocks();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      await fetch(`${botApiUrl}/api/internal/restock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ methodStocks: botStockPayload(methodStocks), secret }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));
    } catch (err: any) {
      console.warn('⚠️ Failed to notify Discord Bot of stock change:', err.message);
    }
  }
}

// What the Discord bot is told about: only the plans and payment methods we still sell.
export const BOT_STOCK_TIERS = ['monthly', 'lifetime'];
export const BOT_STOCK_METHODS = ['robux', 'paypal'];

export function botStockPayload(methodStocks: Record<string, Record<string, number>>) {
  const payload: Record<string, Record<string, number>> = {};
  for (const tier of BOT_STOCK_TIERS) {
    payload[tier] = {};
    for (const method of BOT_STOCK_METHODS) payload[tier][method] = methodStocks[tier]?.[method] ?? 0;
  }
  return payload;
}

export const db = new TicketDatabase();
