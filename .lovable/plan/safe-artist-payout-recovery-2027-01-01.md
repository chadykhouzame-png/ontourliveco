# Safe artist payout recovery

## Goal
Fix the open Project monitoring finding before testing a real deposit or payout, without automatically replacing an artist's payout account or charging anything.

## Verified issue
The current verification and status functions retrieve the saved Stripe account without handling an inaccessible account. Starting onboarding reuses that same saved account, so retrying cannot recover. The Stripe dashboard link has the same assumption.

The monitoring evidence reports an `account_invalid` error. A fresh filtered log lookup returned no entries, so whether this is a stale account or insufficient Stripe key permissions still needs verification. Account replacement must not be inferred from a generic permission error.

## Implementation order
1. Verify the current Stripe connection's Connect permissions and whether the saved account belongs to the intended live platform. If permissions are the problem, preserve the saved account and explain the permission change needed.
2. Add shared, safe error handling for payout verification, status, onboarding and dashboard links. Return an actionable account-unavailable state rather than repeatedly showing a generic failure. Keep secrets and raw Stripe error details out of responses and logs.
3. Update both artist payout panels to distinguish incomplete onboarding from inaccessible accounts and temporary Stripe failures. Provide retry instructions and never claim payouts are ready when verification fails.
4. Add an explicit, confirmed restart option only for a verified obsolete account. Require the signed-in artist's ownership, preserve the old account reference for reconciliation, and block replacement if onboarding was completed or existing payments, checkout sessions, transfers or balances cannot be ruled out. Do not delete a Stripe account or clear the saved account on a routine status check.
5. Create and save a replacement only after those safeguards pass and the artist confirms. Keep the old link intact if creation or saving fails; protect against duplicate restart requests.
6. Verify the recovery and mark the exact Project monitoring finding fixed only after the checks pass.

## Checks
- Tests: valid account reuse; missing account; obsolete-account recovery; generic permission errors; temporary failures; ownership; payment-history protection; concurrent requests; failed replacement save.
- Browser: both payout panels show the correct recovery state and confirmation; cancelling changes nothing; successful mocked onboarding opens the expected link.
- Live read-only verification: confirm the current artist's payout status without creating an account, a booking, a checkout session or a charge.
- Check the latest app build results and run the affected tests.

## Technical details
Update `verify-payout-setup`, `check-connect-status`, `create-connect-account`, `stripe-connect-dashboard`, `PayoutSetupChecklist` and `StripeConnectSetup`. Share account-error classification and recovery safeguards under the existing functions `_shared` directory. Add a private recovery audit record only if required to preserve previous account references; it must not be publicly readable.

## Approval boundary
Approving this plan authorizes the recovery implementation and non-charge checks, not a real payment or automatic replacement of the current artist's account. The artist must explicitly confirm any eligible restart. A real booking, acceptance emails, deposit charge, balance charge and refund remain separate approvals. The existing GST decision remains outside this fix.