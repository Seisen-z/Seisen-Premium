interface DiscordEmbedField {
    name: string;
    value: string;
    inline?: boolean;
}

interface DiscordEmbed {
    title: string;
    description?: string;
    color?: number;
    fields?: DiscordEmbedField[];
    timestamp?: string;
    footer?: { text: string; icon_url?: string };
}

export async function sendDiscordWebhook(content: string | null, embeds: DiscordEmbed[] = []) {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    
    if (!webhookUrl) {
        console.warn('⚠️ Discord webhook URL not configured');
        return;
    }

    try {
        const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                content,
                embeds
            })
        });
        if (!res.ok) {
            console.error(`❌ Discord webhook rejected: HTTP ${res.status}`, await res.text());
            return;
        }
        console.log('✅ Discord notification sent');
    } catch (error: any) {
        console.error('❌ Discord webhook error:', error.message);
    }
}

/**
 * Sends a direct message to a Discord user from the bot (DISCORD_TOKEN). Never throws: a user who has DMs
 * closed (or a missing/invalid token) just returns false, so callers must keep another way to show the key.
 */
export async function sendDiscordDM(userId: string, content: string): Promise<boolean> {
    const token = process.env.DISCORD_TOKEN;
    if (!token || !/^\d{15,25}$/.test(userId)) return false;

    const headers = { 'Content-Type': 'application/json', Authorization: `Bot ${token}` };
    try {
        const channelRes = await fetch('https://discord.com/api/v10/users/@me/channels', {
            method: 'POST',
            headers,
            body: JSON.stringify({ recipient_id: userId }),
            signal: AbortSignal.timeout(10000),
        });
        if (!channelRes.ok) {
            console.error(`❌ Discord DM channel failed: HTTP ${channelRes.status}`);
            return false;
        }
        const channel = await channelRes.json() as { id?: string };
        if (!channel.id) return false;

        const msgRes = await fetch(`https://discord.com/api/v10/channels/${channel.id}/messages`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ content }),
            signal: AbortSignal.timeout(10000),
        });
        if (!msgRes.ok) {
            console.error(`❌ Discord DM rejected: HTTP ${msgRes.status}`);
            return false;
        }
        return true;
    } catch (error: any) {
        console.error('❌ Discord DM error:', error.message);
        return false;
    }
}
