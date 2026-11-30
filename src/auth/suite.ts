import { safeNext } from './next';

/**
 * Suite mode's sign-in: when Ledger is hosted on a Sovereign core, `/sign-in` and `/sign-up` redirect to core at once,
 * through `@sovereignfs/auth`'s `/api/auth/sign-in/sovereign`, keeping where the person was going. Pure, so the outcomes
 * are tested with no server.
 */

/** Where a person is going once signed in: an invitation's page, from Ledger's own `next` or from the `returnTo` the SDK sends back. */
export function destination(query: {
  next?: string | string[] | undefined;
  returnTo?: string | string[] | undefined;
}): string | null {
  return safeNext(query.next) ?? safeNext(query.returnTo);
}

/**
 * What Ledger asks core to do with the person (OpenID Connect `prompt`): **`create`** opens core's sign-up for _Create an account_;
 * **`login`** has them sign in again even with a session there, for something that asks a recent sign-in first.
 */
export type CorePrompt = 'create' | 'login';

/** The address that starts a sign-in at core, coming back to `next` (or the root). */
export function toCore(
  next: string | null,
  prompt?: CorePrompt,
): string {
  const params = new URLSearchParams();
  if (prompt) params.set('prompt', prompt);
  params.set('returnTo', next ?? '/');
  return `/api/auth/sign-in/sovereign?${params.toString()}`;
}

/**
 * The next step for a suite-mode sign-in or sign-up page: **`go`** sends the browser to core;
 * **`message`** shows a short message (e.g. an OAuth error) and a _Try again_ link.
 */
export function suiteStep(
  hasSession: boolean,
  error: string | undefined,
  dest: string | null,
  prompt?: CorePrompt,
): { kind: 'go'; to: string } | { kind: 'message'; error: string };

export function suiteStep(
  hasSession: boolean,
  error: string | undefined,
  dest: string | null,
  prompt?: CorePrompt,
): { kind: 'go'; to: string } | { kind: 'message'; error: string } {
  // Someone with a session who needs fresh auth (e.g. export): send to core with prompt=login.
  if (prompt === 'login') return { kind: 'go', to: toCore(dest, 'login') };
  // Back from core with an error: show a message, not a redirect.
  if (error) return { kind: 'message', error };
  // Someone with a session in suite mode: they should already be here. Redirect to where they were going.
  if (hasSession) return { kind: 'go', to: dest ?? '/' };
  // No session: go straight to core.
  return { kind: 'go', to: toCore(dest, prompt) };
}
