import { describe, expect, it } from 'vitest';
import { destination, suiteStep, toCore } from './suite';

describe('suite mode sign-in and sign-up (pure)', () => {
  it('sends someone with no session to core at once', () => {
    expect(suiteStep(false, undefined, null)).toEqual({
      kind: 'go',
      to: toCore(null),
    });
    expect(toCore(null)).toBe('/api/auth/sign-in/sovereign?returnTo=%2F');
  });

  it('keeps a destination through the redirect', () => {
    const dest = '/accounts/some-id';
    expect(suiteStep(false, undefined, dest)).toEqual({
      kind: 'go',
      to: toCore(dest),
    });
    expect(toCore(dest)).toBe(
      `/api/auth/sign-in/sovereign?returnTo=${encodeURIComponent(dest)}`,
    );
  });

  it('prompts core to create an account', () => {
    expect(toCore(null, 'create')).toBe(
      '/api/auth/sign-in/sovereign?prompt=create&returnTo=%2F',
    );
    expect(suiteStep(false, undefined, null, 'create')).toEqual({
      kind: 'go',
      to: toCore(null, 'create'),
    });
  });

  it('prompts core to re-authenticate', () => {
    expect(suiteStep(false, undefined, '/settings/data', 'login')).toEqual({
      kind: 'go',
      to: toCore('/settings/data', 'login'),
    });
  });

  it('shows a message when coming back with an error', () => {
    expect(suiteStep(false, 'invalid_grant', null)).toEqual({
      kind: 'message',
      error: 'invalid_grant',
    });
  });

  it('redirects a sessioned user to their destination', () => {
    expect(suiteStep(true, undefined, '/budget')).toEqual({
      kind: 'go',
      to: '/budget',
    });
  });

  it('resolves destination from query params', () => {
    expect(destination({ returnTo: '/budget' })).toBe('/budget');
    expect(destination({ next: '/budget' })).toBe('/budget');
    expect(destination({ next: '/budget', returnTo: '/settings' })).toBe('/budget');
    expect(destination({})).toBeNull();
    expect(destination({ next: '/evil?foo=bar' })).toBeNull();
  });
});
