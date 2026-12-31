/**
 * An artist's booking conditions, and the payment step they lead to.
 *
 * The same deposit/balance rule is applied when the checkout is created
 * (supabase/functions/create-booking-payment), so keep the two in step.
 */

export type LateCancellation = 'full_fee' | 'deposit_only';

export interface BookingTerms {
  /** Days of notice needed to cancel; null when the artist has not set one. */
  cancellationDays: number | null;
  /** 0 = no deposit, 100 = everything up front. */
  depositPercent: number;
  depositRefundable: boolean;
  /** What a cancellation inside the notice period costs the venue. */
  lateCancellation: LateCancellation;
  note?: string | null;
}

export const CANCELLATION_DAY_OPTIONS = [7, 14, 30, 60, 90] as const;

export const EMPTY_TERMS: BookingTerms = {
  cancellationDays: null,
  depositPercent: 0,
  depositRefundable: false,
  lateCancellation: 'full_fee',
  note: null,
};

function lateChoice(value: unknown): LateCancellation {
  return value === 'deposit_only' ? 'deposit_only' : 'full_fee';
}

export function termsFromArtist(artist: any): BookingTerms {
  return {
    cancellationDays: artist?.cancellation_notice_days ?? null,
    depositPercent: artist?.deposit_percent ?? 0,
    depositRefundable: !!artist?.deposit_refundable,
    lateCancellation: lateChoice(artist?.late_cancellation_policy),
    note: artist?.booking_terms_note ?? null,
  };
}

export function termsFromBooking(booking: any): BookingTerms {
  return {
    cancellationDays: booking?.terms_cancellation_days ?? null,
    depositPercent: booking?.terms_deposit_percent ?? 0,
    depositRefundable: !!booking?.terms_deposit_refundable,
    lateCancellation: lateChoice(booking?.terms_late_cancellation),
    note: booking?.terms_note ?? null,
  };
}

/** Database columns for the conditions stored on one booking request. */
export function termsToBookingColumns(terms: BookingTerms) {
  return {
    terms_cancellation_days: terms.cancellationDays,
    terms_deposit_percent: terms.depositPercent,
    terms_deposit_refundable: terms.depositPercent > 0 ? terms.depositRefundable : false,
    terms_late_cancellation: terms.lateCancellation,
    terms_note: terms.note?.trim() || null,
  };
}

/** Database columns for the conditions stored on the artist's profile. */
export function termsToArtistColumns(terms: BookingTerms) {
  return {
    cancellation_notice_days: terms.cancellationDays,
    deposit_percent: terms.depositPercent,
    deposit_refundable: terms.depositPercent > 0 ? terms.depositRefundable : false,
    late_cancellation_policy: terms.lateCancellation,
    booking_terms_note: terms.note?.trim() || null,
  };
}

export function hasTerms(terms: BookingTerms): boolean {
  return terms.cancellationDays != null || terms.depositPercent > 0 || !!terms.note?.trim();
}

/** The conditions as plain sentences, in the order a venue should read them. */
export function describeTerms(terms: BookingTerms): string[] {
  const lines: string[] = [];
  const days = terms.cancellationDays;
  const deposit = terms.depositPercent;

  if (days == null) {
    lines.push('No cancellation period has been set.');
  } else if (days === 0) {
    lines.push('Free cancellation at any time before the gig.');
  } else {
    lines.push(`Free cancellation up to ${days} days before the gig.`);
    if (terms.lateCancellation === 'full_fee') {
      lines.push(`Cancelling with less than ${days} days' notice: the full agreed fee is still owed.`);
    } else if (deposit > 0) {
      lines.push(`Cancelling with less than ${days} days' notice: the artist keeps the deposit and nothing more is owed.`);
    } else {
      lines.push(`Cancelling with less than ${days} days' notice: no fee is owed.`);
    }
  }

  if (deposit <= 0) {
    lines.push('No deposit required.');
  } else if (deposit >= 100) {
    lines.push('Full payment is due when the booking is accepted.');
  } else {
    lines.push(`${deposit}% deposit is due when the booking is accepted; the balance is due before the gig.`);
  }

  if (deposit > 0) {
    if (!terms.depositRefundable) {
      lines.push('The deposit is non-refundable.');
    } else if (days != null && days > 0) {
      lines.push(`The deposit is refunded if the venue cancels with at least ${days} days' notice.`);
    } else {
      lines.push('The deposit is refundable.');
    }
  }

  if (terms.note?.trim()) lines.push(terms.note.trim());
  return lines;
}

export type PaymentPart = 'deposit' | 'balance' | 'full' | 'none';

export interface PaymentStep {
  part: PaymentPart;
  /** Amount before GST, in cents. */
  cents: number;
}

/** What the venue pays next: the deposit, then the balance, or everything at once. */
export function nextPaymentStep(input: {
  fee: number | null | undefined;
  depositPercent: number | null | undefined;
  depositPaidCents: number | null | undefined;
  paymentStatus?: string | null;
}): PaymentStep {
  const totalCents = Math.round((input.fee ?? 0) * 100);
  if (input.paymentStatus === 'paid' || totalCents <= 0) return { part: 'none', cents: 0 };

  if (input.depositPaidCents != null) {
    const balance = totalCents - input.depositPaidCents;
    return balance > 0 ? { part: 'balance', cents: balance } : { part: 'none', cents: 0 };
  }

  const percent = input.depositPercent ?? 0;
  if (percent > 0 && percent < 100) {
    return { part: 'deposit', cents: Math.round((totalCents * percent) / 100) };
  }
  return { part: 'full', cents: totalCents };
}

/** 41250 → "A$412.50", 80000 → "A$800". */
export function formatAud(cents: number): string {
  const whole = cents % 100 === 0;
  return `A$${(cents / 100).toLocaleString('en-AU', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** True when the gig is closer than the notice period allows for a free cancellation. */
export function isInsideNoticePeriod(gigDate: string, cancellationDays: number | null, today = new Date()): boolean {
  if (cancellationDays == null || cancellationDays <= 0) return false;
  const gig = new Date(`${gigDate}T00:00:00`);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysAway = Math.round((gig.getTime() - start.getTime()) / 86_400_000);
  return daysAway < cancellationDays;
}
