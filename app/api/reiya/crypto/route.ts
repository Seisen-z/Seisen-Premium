import type { NextRequest } from 'next/server';
import { CLAIM_TTL_SECONDS, claimCookie } from '@/lib/server/reiya-purchase';
import { createReiyaCryptoPurchase, prepaidOrigin } from '@/lib/server/reiya-prepaid';
import { purchaseBody, purchaseError, purchaseIp, purchaseResponse, requireClientEmail } from '@/lib/server/reiya-purchase-http';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const origin = prepaidOrigin(request);
    const email = requireClientEmail(request);
    const body = await purchaseBody(request);
    const purchase = await createReiyaCryptoPurchase({ ...(body && typeof body === 'object' ? body : {}), email }, purchaseIp(request), origin);
    const response = purchaseResponse({ invoiceUrl: purchase.invoiceUrl });
    response.cookies.set(claimCookie(purchase.purchaseId), purchase.claim, {
      httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax',
      path: '/api/reiya/receipt', maxAge: CLAIM_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    return purchaseError(error);
  }
}
