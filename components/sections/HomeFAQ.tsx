'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { paymentMethodsText } from '@/lib/premium-plans';

const FAQS = [
  {
    q: 'Is Seisen free to use?',
    a: 'Yes. Free scripts are accessible to everyone with no sign-up. Just complete the quick key system and you are in. Premium removes the key system entirely.',
  },
  {
    q: 'What does Premium include?',
    a: 'Full access to every script (free and premium), no key system ever, priority support, and early access to new releases. Available as 1-week, 1-month or lifetime keys.',
  },
  {
    q: 'How does the key system work?',
    a: 'Complete the checkpoint links on the Get Key page. Once done, you receive a key that lasts from 1 hour up to 48 hours. Premium members skip this entirely.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'We accept ' + paymentMethodsText() + '. Keys are delivered automatically once the payment is confirmed.',
  },
  {
    q: 'Is it safe to use Seisen scripts?',
    a: 'Every script is tested and verified before release. We recommend using an alt account, as with any third-party script.',
  },
];

export default function HomeFAQ() {
  return (
    <section aria-labelledby="home-faq" className="px-4 py-20 md:py-28">
      <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1.4fr_1fr] md:items-center">
        <div>
          <h2 id="home-faq" className="text-2xl font-semibold tracking-tight md:text-3xl">Frequently asked questions</h2>
          <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FAQS.map(({ q, a }, i) => (
              <details key={q} className="group py-4" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white/90 [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={16} className="shrink-0 text-white/50 transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-white/60">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-white/55">
            Have more questions? <Link href="/faq" className="underline underline-offset-4 hover:text-white">Visit the full FAQ</Link> or{' '}
            <Link href="/client/support" className="underline underline-offset-4 hover:text-white">contact support</Link>.
          </p>
        </div>
        <div aria-hidden="true" className="relative hidden aspect-square overflow-hidden rounded-2xl bg-[linear-gradient(160deg,#164e63,#0f172a_55%,#134e4a)] md:grid md:place-items-center">
          <div className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0,transparent_46px,rgba(255,255,255,0.06)_46px,rgba(255,255,255,0.06)_92px)]" />
          <span className="relative text-[9rem] leading-none font-bold text-white/15">?</span>
        </div>
      </div>
    </section>
  );
}
