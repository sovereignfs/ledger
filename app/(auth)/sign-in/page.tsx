import { notFound, redirect } from 'next/navigation';
import { AuthShell } from '@/src/auth/screens/AuthShell';
import { SignInForm } from '@/src/auth/screens/SignInForm';
import { oauthErrorMessage } from '@/src/auth/messages';
import { authSettings, mailAvailable, signUpAvailable } from '@/src/auth/server';
import { getSession } from '@/src/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const settings = authSettings();
  if (!settings) notFound(); // off‑mode → 404
  if (await getSession()) redirect('/'); // already signed in

  const { error } = await searchParams;

  // Suite mode: Sovereign sign‑in is the only way in; delegate to the suite page.
  if (settings.sovereign) {
    const qs = typeof error === 'string' ? `?error=${encodeURIComponent(error)}` : '';
    redirect(`/sign-in/suite${qs}`);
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
