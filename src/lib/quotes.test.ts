import { describe, it, expect } from 'vitest';
import { getQuote, QUOTE_INTERVAL_MS, QUOTES } from './quotes';

describe('getQuote', () => {
  it('stays the same within a 25-minute window and changes after 25 minutes', () => {
    const start = 1_700_000_000_000 - (1_700_000_000_000 % QUOTE_INTERVAL_MS);
    expect(getQuote(start)).toEqual(getQuote(start + QUOTE_INTERVAL_MS - 1));
    expect(getQuote(start + QUOTE_INTERVAL_MS)).not.toEqual(getQuote(start));
  });

  it('wraps around the quote list cleanly', () => {
    expect(getQuote(QUOTES.length * QUOTE_INTERVAL_MS)).toEqual(getQuote(0));
    expect(getQuote(-1)).toEqual(QUOTES[QUOTES.length - 1]);
  });
});
