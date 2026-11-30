import { SuitePage } from '@/src/auth/suite-page';
import { destination } from '@/src/auth/suite';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in with Sovereign' };

export default async function SuiteSignInPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string | string[];
    next?: string | string[];
    returnTo?: string | string[];
  }>;
}) {
  const { error, ...query } = await searchParams;
  return (
    <SuitePage error={typeof error === 'string' ? error : undefined} dest={destination(query)} />
  );
}
