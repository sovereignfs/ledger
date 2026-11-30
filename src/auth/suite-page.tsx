import { notFound, redirect } from 'next/navigation';
import { AuthShell } from './screens/AuthShell';
import { oauthErrorMessage } from './messages';
import { authSettings } from './server';
import { getSession } from './session';
import { suiteStep } from './suite';

/**
 * `/sign-in` in suite mode: a redirect to core, or, back from core with `?error=`, the reason and _Try again_.
 * Nothing for a standalone instance, whose pages render their forms instead. This page is called from the
 * sign-in page only when `authSettings()?.sovereign` is true (suite mode).
 */
export async function SuitePage({ error }: { error?: string }) {
  if (!authSettings()?.sovereign) notFound();
  const step = suiteStep((await getSession()) !== null, error, null);
  if (step.kind === 'go') redirect(step.to);
  return (
    <AuthShell title="Sign in to Ledger">
      <p>{oauthErrorMessage(step.error)}</p>
    </AuthShell>
  );
}
