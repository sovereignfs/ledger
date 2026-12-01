import { notFound, redirect } from 'next/navigation';
import { AuthShell } from '@/src/auth/screens/AuthShell';
import { SignInForm } from '@/src/auth/screens/SignInForm';
import { oauthErrorMessage } from '@/src/auth/messages';
import { authSettings, mailAvailable, signUpAvailable } from '@/src/auth/server';
import { getSession } from '@/src/auth/session';
import { safeNext } from '@/src/auth/next';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; next?: string | string[] }>;
}) {
  const settings = authSettings();
  if (!settings) notFound(); // off‑mode → 404
  if (await getSession()) redirect('/'); // already signed in

  const { error, next } = await searchParams;

  // Suite mode: Sovereign sign‑in is the only way in; delegate to the suite page, keeping the error and where they were going.
  if (settings.sovereign) {
    const params = new URLSearchParams();
    if (typeof error === 'string') params.set('error', error);
    const dest = safeNext(next);
    if (dest) params.set('next', dest);
    redirect(`/sign-in/suite${params.size ? `?${params}` : ''}`);
  }

  return (
    <AuthShell title="Sign in to Ledger">
      <SignInForm
        local={
          settings.local
            ? { canSignUp: await signUpAvailable(), canReset: mailAvailable() }
            : undefined
        }
        sovereign={!!settings.sovereign}
        failure={oauthErrorMessage(typeof error === 'string' ? error : undefined)}
      />
    </AuthShell>
  );
}
