import type { BookingRequest } from '@/types/database';

type BookingWithLatestOffer = Pick<BookingRequest, 'last_offer_by_user_id'>;

/** True when this account made the most recent offer or counter-offer. */
export function isLatestOfferer(
  booking: BookingWithLatestOffer,
  userId: string | null | undefined,
): boolean {
  return Boolean(userId && booking.last_offer_by_user_id === userId);
}

/**
 * Nobody can accept their own offer: only the participant who received the
 * latest offer may accept. Mirrors enforce_booking_request_recipient_acceptance.
 */
export function canAcceptBookingRequest(
  booking: BookingWithLatestOffer,
  userId: string | null | undefined,
): boolean {
  return Boolean(
    userId
    && booking.last_offer_by_user_id
    && booking.last_offer_by_user_id !== userId
  );
}
