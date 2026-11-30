import { SuitePage } from '@/src/auth/suite-page';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in with Sovereign' };

export default async function SuiteSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  return <SuitePage error={typeof error === 'string' ? error : undefined} />;
}
