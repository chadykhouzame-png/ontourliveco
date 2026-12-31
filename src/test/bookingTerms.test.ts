import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { formatAbn, isValidAbn } from '@/lib/abn';
import {
  describeTerms,
  formatAud,
  hasTerms,
  isInsideNoticePeriod,
  nextPaymentStep,
  termsFromArtist,
  type BookingTerms,
} from '@/lib/bookingTerms';
import { invoiceView, type BookingInvoice } from '@/lib/invoicePdf';

const terms = (patch: Partial<BookingTerms> = {}): BookingTerms => ({
  cancellationDays: 14,
  depositPercent: 50,
  depositRefundable: false,
  lateCancellation: 'full_fee',
  note: null,
  ...patch,
});

describe('ABN check', () => {
  it('accepts a real ABN with or without spaces and rejects a wrong check digit', () => {
    expect(isValidAbn('51 824 753 556')).toBe(true);
    expect(isValidAbn('51824753556')).toBe(true);
    expect(isValidAbn('51 824 753 557')).toBe(false);
    expect(isValidAbn('1234567890')).toBe(false);
    expect(formatAbn('51824753556')).toBe('51 824 753 556');
  });
});

describe('artist booking conditions', () => {
  it('describes a 14-day period with a 50% non-refundable deposit', () => {
    expect(describeTerms(terms())).toEqual([
      'Free cancellation up to 14 days before the gig.',
      "Cancelling with less than 14 days' notice: the full agreed fee is still owed.",
      '50% deposit is due when the booking is accepted; the balance is due before the gig.',
      'The deposit is non-refundable.',
    ]);
  });

  it('lets each artist choose that a late cancellation only costs the deposit', () => {
    const lines = describeTerms(terms({ cancellationDays: 30, lateCancellation: 'deposit_only', depositRefundable: true }));
    expect(lines).toContain("Cancelling with less than 30 days' notice: the artist keeps the deposit and nothing more is owed.");
    expect(lines).toContain("The deposit is refunded if the venue cancels with at least 30 days' notice.");
  });

  it('treats a profile with nothing set as having no conditions to agree to', () => {
    const empty = termsFromArtist({});
    expect(hasTerms(empty)).toBe(false);
    expect(describeTerms(empty)).toEqual(['No cancellation period has been set.', 'No deposit required.']);
    expect(hasTerms(terms({ cancellationDays: 60, depositPercent: 0 }))).toBe(true);
  });

  it('knows when a gig is inside the cancellation period', () => {
    const today = new Date(2027, 0, 1);
    expect(isInsideNoticePeriod('2027-01-10', 14, today)).toBe(true);
    expect(isInsideNoticePeriod('2027-01-15', 14, today)).toBe(false);
    expect(isInsideNoticePeriod('2027-01-02', null, today)).toBe(false);
  });
});

describe('deposit then balance payments', () => {
  it('charges the deposit first, then the balance, then nothing', () => {
    expect(nextPaymentStep({ fee: 825, depositPercent: 50, depositPaidCents: null })).toEqual({ part: 'deposit', cents: 41250 });
    expect(nextPaymentStep({ fee: 825, depositPercent: 50, depositPaidCents: 41250, paymentStatus: 'deposit_paid' })).toEqual({ part: 'balance', cents: 41250 });
    expect(nextPaymentStep({ fee: 825, depositPercent: 50, depositPaidCents: 41250, paymentStatus: 'paid' })).toEqual({ part: 'none', cents: 0 });
  });

  it('charges everything at once without a deposit or with a 100% deposit', () => {
    expect(nextPaymentStep({ fee: 800, depositPercent: 0, depositPaidCents: null })).toEqual({ part: 'full', cents: 80000 });
    expect(nextPaymentStep({ fee: 800, depositPercent: 100, depositPaidCents: null })).toEqual({ part: 'full', cents: 80000 });
  });

  it('formats amounts in Australian dollars', () => {
    expect(formatAud(41250)).toBe('A$412.50');
    expect(formatAud(120000)).toBe('A$1,200');
  });

  it('uses the same deposit rule when the checkout is created and confirmed', () => {
    const checkout = readFileSync('supabase/functions/create-booking-payment/index.ts', 'utf8');
    expect(checkout).toContain('Math.round(totalAmountCents * depositPercent / 100)');
    expect(checkout).toContain('totalAmountCents - depositPaidCents');
    expect(checkout).toContain('payment_part: paymentPart');
    const webhook = readFileSync('supabase/functions/stripe-webhook/index.ts', 'utf8');
    expect(webhook).toContain('payment_status: "deposit_paid"');
    expect(webhook).toContain('deposit_paid_cents: session.amount_subtotal');
  });
});

describe('automatic invoice', () => {
  const invoice: BookingInvoice = {
    id: 'i1', booking_request_id: 'b1', invoice_number: 'OTL-2027-00001', issued_at: '2027-01-02T03:00:00Z',
    supplier_name: 'Example Music Pty Ltd', supplier_abn: '51824753556', supplier_gst_registered: true,
    supplier_address: null, artist_name: 'DJ Example', recipient_name: 'Example Bar', recipient_city: 'Sydney, Australia',
    service_date: '2027-03-14', start_time: '20:00', end_time: '23:00',
    amount: 800, gst_amount: 80, total_amount: 880, deposit_percent: 50, deposit_amount: 440,
    deposit_refundable: false, cancellation_days: 14, late_cancellation: 'full_fee', terms_note: null,
  };

  it('shows the ABN, 10% GST, deposit and balance for a GST-registered artist', () => {
    const view = invoiceView(invoice);
    expect(view.title).toBe('Tax invoice');
    expect(view.from).toContain('ABN 51 824 753 556');
    expect(view.rows).toEqual([
      ['Performance fee', 'A$800'],
      ['GST (10%)', 'A$80'],
      ['Total', 'A$880'],
      ['Deposit due on acceptance (50%)', 'A$440'],
      ['Balance due before the gig', 'A$440'],
    ]);
    expect(view.conditions).toContain('The deposit is non-refundable.');
  });

  it('charges no GST and is a plain invoice when the artist is not registered', () => {
    const view = invoiceView({ ...invoice, supplier_gst_registered: false, gst_amount: 0, total_amount: 800, deposit_amount: 400 });
    expect(view.title).toBe('Invoice');
    expect(view.rows[1]).toEqual(['GST', 'Not charged']);
    expect(view.rows[2]).toEqual(['Total', 'A$800']);
  });

  it('is created by the database on acceptance and cannot be written from the app', () => {
    const sql = readFileSync('drizzle/migrations/0009_artist_booking_conditions_and_invoices.sql', 'utf8');
    expect(sql).toContain('create_booking_invoice_on_acceptance');
    expect(sql).toContain('GRANT SELECT ON public.booking_invoices TO authenticated');
    expect(sql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*booking_invoices TO authenticated/);
    const later = readFileSync('drizzle/migrations/0010_late_cancellation_choice_and_deposit_payments.sql', 'utf8');
    expect(later).toContain('BOOKING_PAYMENT_FIELDS_LOCKED');
    expect(later).toContain('BOOKING_TERMS_LOCKED');
  });
});
