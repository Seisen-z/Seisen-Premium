import type { NextRequest } from 'next/server';
import { ReiyaPurchaseError } from '@/lib/server/reiya-purchase';
import {
  REIYA_ROBUX_COOKIE, claimReiyaRobux, prepaidOrigin, startReiyaRobux,
} from '@/lib/server/reiya-prepaid';
import { purchaseBody, purchaseError, purchaseIp, purchaseResponse, requireClientEmail } from '@/lib/server/reiya-purchase-http';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const origin = prepaidOrigin(request);
    const email = requireClientEmail(request);
    const raw = await purchaseBody(request);
    const body = { ...(raw && typeof raw === 'object' ? raw : {}), email } as Record<string, unknown>;
    const action = body && typeof body === 'object' && 'action' in body ? body.action : null;
    if (action === 'start') {
      const { cookie, ...result } = await startReiyaRobux(body, purchaseIp(request));
      const response = purchaseResponse({ success: true, ...result });
      response.cookies.set(REIYA_ROBUX_COOKIE, cookie, {
        httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/api/reiya/robux', maxAge: 2 * 60 * 60,
      });
      return response;
    }
    if (action === 'check' || action === 'claim') {
      return purchaseResponse({ success: true, ...await claimReiyaRobux(body, request.cookies.get(REIYA_ROBUX_COOKIE)?.value, purchaseIp(request)) });
    }
    throw new ReiyaPurchaseError(400, 'Invalid request.');
  } catch (error) {
    return purchaseError(error);
  }
}
