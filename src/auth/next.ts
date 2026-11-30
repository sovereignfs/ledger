/**
 * **Where to go after signing in** (DESIGN.md §13.1): an invitation's link is kept through the sign-in round trip as `?next=<path>`.
 * Only a known Ledger path is ever followed: any other value is taken for none, so the parameter cannot send a person to another site.
 * Pure.
 */
const LEDGER_PATH = /^\/(?:accounts|budget|transactions|jars|recurring|reports|setup|invite|account)\b/;

export function safeNext(value: string | string[] | undefined | null): string | null {
  return typeof value === 'string' && LEDGER_PATH.test(value) ? value : null;
}

/** The query that carries a destination to the other of the two pages, or nothing. */
export const nextQuery = (next: string | null): string =>
  next ? `?next=${encodeURIComponent(next)}` : '';
