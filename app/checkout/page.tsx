'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { CheckoutPanel } from '@/components/checkout/CheckoutPanel';

function CheckoutContent() {
  const searchParams = useSearchParams();
  return <CheckoutPanel plan={searchParams.get('plan') ?? ''} method={searchParams.get('method') ?? undefined} />;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
