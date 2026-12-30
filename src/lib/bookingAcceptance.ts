import type { BookingRequest } from '@/types/database';

type BookingWithSender = Pick<BookingRequest, 'requested_by_user_id'>;

export function isBookingRequestSender(
  booking: BookingWithSender,
  userId: string | null | undefined,
): boolean {
  return Boolean(userId && booking.requested_by_user_id === userId);
}

export function canAcceptBookingRequest(
  booking: BookingWithSender,
  userId: string | null | undefined,
): boolean {
  return Boolean(
    userId
    && booking.requested_by_user_id
    && booking.requested_by_user_id !== userId
  );
}
