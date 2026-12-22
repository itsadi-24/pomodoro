'use client';

import { getQuote } from '@/lib/quotes';

interface Props {
  now: number;
}

/** Subtle motivational quote that rotates every 25 minutes. */
export function Quote({ now }: Props) {
  const quote = getQuote(now);
  return (
    <figure className="flex max-w-xl flex-col items-center gap-1 px-4 text-center">
      <blockquote
        suppressHydrationWarning
        className="font-serif text-[16px] font-normal leading-snug tracking-[0.01em] text-text/85 [text-shadow:0_1px_18px_rgba(7,8,22,0.75)] sm:text-[18px]"
      >
        &ldquo;{quote.text}&rdquo;
      </blockquote>
      <figcaption suppressHydrationWarning className="text-[11px] tracking-wide text-faint">
        — {quote.author}
      </figcaption>
    </figure>
  );
}
