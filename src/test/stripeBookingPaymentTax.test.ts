import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';

const checkoutSource = readFileSync(
  path.resolve(__dirname, '../../supabase/functions/create-booking-payment/index.ts'),
  'utf8',
);
const reconciliationSource = readFileSync(
  path.resolve(__dirname, '../../supabase/functions/reconcile-payments/index.ts'),
  'utf8',
);
const testCheckoutSource = readFileSync(
  path.resolve(__dirname, '../../supabase/functions/create-test-checkout/index.ts'),
  'utf8',
);

describe('booking checkout GST rules', () => {
  it('creates the booking checkout in Australian dollars', () => {
    expect(checkoutSource).toContain('currency: "aud"');
    expect(checkoutSource).not.toContain('currency: "gbp"');
    expect(testCheckoutSource).toContain('currency: "aud"');
    expect(testCheckoutSource).not.toContain('currency: "usd"');
  });

  it('adds GST through Stripe Tax using the confirmed Professional Services category', () => {
    expect(checkoutSource).toContain('automatic_tax: { enabled: true }');
    expect(checkoutSource).toContain('tax_behavior: "exclusive"');
    expect(checkoutSource).toContain('tax_code: "txcd_20060000"');
  });

  it('collects the billing address needed to determine the venue tax jurisdiction', () => {
    expect(checkoutSource).toContain('billing_address_collection: "required"');
  });

  it('reconciles the booking fee against the pre-tax subtotal in matching units', () => {
    expect(reconciliationSource).toContain('Math.round(booking.payment_amount * 100) - (booking.deposit_paid_cents ?? 0)');
    expect(reconciliationSource).toContain('expectedSubtotal !== s.amount_subtotal');
    expect(reconciliationSource).not.toContain('booking.payment_amount !== s.amount_total');
  });
});
