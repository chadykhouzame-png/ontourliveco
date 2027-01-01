export type PayoutErrorCode = 'account_unavailable' | 'stripe_permissions' | 'stripe_unavailable';

// Stripe account_invalid is ambiguous: a missing permission can produce it too.
// Neither this classifier nor a status read may clear or replace an account.
export function payoutFailure(error: unknown): { code: PayoutErrorCode; error: string } {
  const stripeError = error as { code?: string; type?: string; statusCode?: number } | null;
  if (stripeError?.code === 'account_invalid' || stripeError?.code === 'resource_missing') {
    return {
      code: 'account_unavailable',
      error: 'Your saved Stripe payout account cannot be accessed. On Tour Live must check its Stripe Connect permissions and account connection. Your saved account has not been changed. Retry after the connection is corrected.',
    };
  }
  if (stripeError?.type === 'StripePermissionError' || stripeError?.statusCode === 403) {
    return {
      code: 'stripe_permissions',
      error: 'On Tour Live needs Stripe Connect account permissions to check or continue payout setup. Your saved account has not been changed. Retry after the connection permissions are corrected.',
    };
  }
  return {
    code: 'stripe_unavailable',
    error: 'Payout setup could not be checked right now. Your saved account has not been changed. Please retry.',
  };
}