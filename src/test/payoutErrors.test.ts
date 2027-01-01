import { describe, expect, it } from 'vitest';
import { payoutFailure } from '../../supabase/functions/_shared/payout-errors';

describe('safe payout error handling', () => {
  it('does not treat an inaccessible account as permission to replace it', () => {
    expect(payoutFailure({ code: 'account_invalid', type: 'StripePermissionError' })).toEqual({
      code: 'account_unavailable',
      error: expect.stringContaining('Your saved account has not been changed'),
    });
  });
  it('distinguishes missing Connect permissions from incomplete onboarding', () => {
    expect(payoutFailure({ type: 'StripePermissionError', statusCode: 403 }).code).toBe('stripe_permissions');
  });
  it('does not assume a missing resource is safe to replace', () => {
    expect(payoutFailure({ code: 'resource_missing' }).code).toBe('account_unavailable');
  });
  it('offers retry for temporary failures', () => {
    expect(payoutFailure({ type: 'StripeConnectionError' })).toEqual({
      code: 'stripe_unavailable', error: expect.stringContaining('Please retry'),
    });
  });
  it('never returns raw Stripe messages or credentials', () => {
    const result = payoutFailure({ code: 'account_invalid', message: 'private-provider-details' });
    expect(JSON.stringify(result)).not.toContain('private-provider-details');
  });
});