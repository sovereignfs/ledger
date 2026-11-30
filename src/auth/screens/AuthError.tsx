import { AuthFooter } from '@sovereignfs/ui';
import { useSearchParams } from 'next/navigation';

/** Renders an OAuth error message inside the standard AuthFooter. */
export function AuthError({}) {
  const params = useSearchParams();
  const error = params.get('error');
  if (!error) return null;
  return <AuthFooter>{error}</AuthFooter>;
}
