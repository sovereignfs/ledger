import { describe, expect, it } from 'vitest';
import { safeNext } from './next';

/** Where to go after signing in: only a known Ledger page, so `?next=` cannot point anywhere else. */
describe('safeNext', () => {
  it('keeps a known page and its sub-pages', () => {
    expect(safeNext('/budget')).toBe('/budget');
    expect(safeNext('/settings/data')).toBeNull(); // not a page of Ledger's
    expect(safeNext('/accounts/a-1')).toBe('/accounts/a-1');
    expect(safeNext('/payees')).toBe('/payees');
  });

  it('takes for none anything that is not this app’s own page', () => {
    for (const value of [
      undefined,
      null,
      '',
      '/',
      '//evil.example.com',
      'https://evil.example.com',
      '/evil',
      '/setupper', // a prefix of a name, not the page
      '/accounts?x=1', // a query is not a page
    ])
      expect(safeNext(value)).toBeNull();
  });
});
