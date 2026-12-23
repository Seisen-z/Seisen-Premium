'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Quote } from 'lucide-react';

export interface Review { content: string; author: string; role: string; avatar: string }

export default function TestimonialSlider({ reviews }: { reviews: Review[] }) {
  const [index, setIndex] = useState(0);
  if (!reviews.length) return null;
  const review = reviews[index % reviews.length];
  const go = (step: number) => setIndex(i => (i + step + reviews.length) % reviews.length);

  return (
    <div className="flex items-center gap-3 md:gap-5">
      <button type="button" onClick={() => go(-1)} aria-label="Previous review"
        className="hidden size-10 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition hover:border-line-strong hover:text-ink md:grid"><ArrowLeft size={16} /></button>
      <div className="grid min-w-0 flex-1 gap-4 md:grid-cols-[260px_1fr]">
        <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-raised md:aspect-auto md:min-h-[300px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={review.avatar} alt={review.author} width={512} height={512} loading="lazy" className="absolute inset-0 size-full object-cover" />
        </div>
        <figure className="flex flex-col justify-center rounded-3xl bg-surface p-7 md:p-10">
          <Quote size={30} className="fill-accent-300 text-accent-400" aria-hidden="true" />
          <blockquote className="mt-4 text-xl italic leading-snug tracking-tight text-ink md:text-2xl">{review.content}</blockquote>
          <figcaption className="mt-6">
            <p className="text-sm font-semibold text-ink">{review.author}</p>
            <p className="text-xs text-ink-subtle">{review.role}</p>
          </figcaption>
        </figure>
      </div>
      <button type="button" onClick={() => go(1)} aria-label="Next review"
        className="hidden size-10 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition hover:border-line-strong hover:text-ink md:grid"><ArrowRight size={16} /></button>
    </div>
  );
}
