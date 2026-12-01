import { notFound, redirect } from 'next/navigation';
import { AuthShell } from './screens/AuthShell';
import { oauthErrorMessage } from './messages';
import { authSettings } from './server';
import { getSession } from './session';
import { suiteStep, toCore } from './suite';

/**
 * `/sign-in` in suite mode: a redirect to core, or, back from core with `?error=`, the reason and _Try again_.
 * Nothing for a standalone instance, whose pages render their forms instead. This page is called from the
 * sign-in page only when `authSettings()?.sovereign` is true (suite mode). `dest` is where to go once signed in,
 * already checked by `safeNext`.
 */
export async function SuitePage({ error, dest }: { error?: string; dest: string | null }) {
  if (!authSettings()?.sovereign) notFound();
  const step = suiteStep((await getSession()) !== null, error, dest);
  if (step.kind === 'go') redirect(step.to);
  return (
    <AuthShell title="Sign in to Ledger">
      <p>{oauthErrorMessage(step.error)}</p>
      {/* _Try again_ starts the round trip to core once more; it is a plain link, as the address is the SDK's route, not a page. */}
      <p>
        <a href={toCore(dest)}>Try again</a>
      </p>
    </AuthShell>
  );
}
