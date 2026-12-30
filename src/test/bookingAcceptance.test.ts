import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { canAcceptBookingRequest, isBookingRequestSender } from '@/lib/bookingAcceptance';

const request = { requested_by_user_id: 'sender-id' };

describe('booking request acceptance', () => {
  it('does not allow the person who sent the request to accept it', () => {
    expect(isBookingRequestSender(request, 'sender-id')).toBe(true);
    expect(canAcceptBookingRequest(request, 'sender-id')).toBe(false);
  });

  it('allows the other party to accept it', () => {
    expect(isBookingRequestSender(request, 'recipient-id')).toBe(false);
    expect(canAcceptBookingRequest(request, 'recipient-id')).toBe(true);
  });

  it('does not allow acceptance without a signed-in user and recorded sender', () => {
    expect(canAcceptBookingRequest(request, null)).toBe(false);
    expect(canAcceptBookingRequest({ requested_by_user_id: '' }, 'recipient-id')).toBe(false);
  });

  it('enforces the sender and recipient rule in the database, not only in the interface', () => {
    const sql = readFileSync('drizzle/migrations/0006_only_booking_recipient_can_accept.sql', 'utf8');
    expect(sql).toContain('BOOKING_REQUESTER_CANNOT_ACCEPT');
    expect(sql).toContain('BOOKING_ONLY_RECIPIENT_CAN_ACCEPT');
    expect(sql).toContain('BOOKING_REQUEST_SENDER_IMMUTABLE');
    expect(sql).toContain('BEFORE INSERT OR UPDATE ON public.booking_requests');
    expect(sql).toContain('NEW.requested_by_user_id := auth.uid()');
  });
});
