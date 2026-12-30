import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { canAcceptBookingRequest, isLatestOfferer } from '@/lib/bookingAcceptance';

const VENUE = 'venue-user';
const ARTIST = 'artist-user';

describe('booking request acceptance', () => {
  it('does not let the sender accept a brand-new request; the receiver can', () => {
    const venueSent = { last_offer_by_user_id: VENUE };
    expect(isLatestOfferer(venueSent, VENUE)).toBe(true);
    expect(canAcceptBookingRequest(venueSent, VENUE)).toBe(false);
    expect(canAcceptBookingRequest(venueSent, ARTIST)).toBe(true);

    const artistSent = { last_offer_by_user_id: ARTIST };
    expect(canAcceptBookingRequest(artistSent, ARTIST)).toBe(false);
    expect(canAcceptBookingRequest(artistSent, VENUE)).toBe(true);
  });

  it('lets the venue that sent the request accept the artist\'s counter-offer', () => {
    const afterArtistCounter = { last_offer_by_user_id: ARTIST };
    expect(canAcceptBookingRequest(afterArtistCounter, VENUE)).toBe(true);
    expect(canAcceptBookingRequest(afterArtistCounter, ARTIST)).toBe(false);
  });

  it('lets the artist that sent the request accept the venue\'s revised offer', () => {
    const afterVenueRevision = { last_offer_by_user_id: VENUE };
    expect(canAcceptBookingRequest(afterVenueRevision, ARTIST)).toBe(true);
    expect(canAcceptBookingRequest(afterVenueRevision, VENUE)).toBe(false);
  });

  it('does not allow acceptance without a signed-in user or a recorded offerer', () => {
    expect(canAcceptBookingRequest({ last_offer_by_user_id: VENUE }, null)).toBe(false);
    expect(canAcceptBookingRequest({ last_offer_by_user_id: '' }, ARTIST)).toBe(false);
  });

  it('enforces the latest-offer rule in the database, not only in the interface', () => {
    const sql = readFileSync('drizzle/migrations/0007_latest_offer_recipient_can_accept.sql', 'utf8');
    expect(sql).toContain('BOOKING_OFFERER_CANNOT_ACCEPT');
    expect(sql).toContain('BOOKING_ONLY_RECIPIENT_CAN_ACCEPT');
    expect(sql).toContain('BOOKING_REQUEST_SENDER_IMMUTABLE');
    expect(sql).toContain('BOOKING_LATEST_OFFER_IMMUTABLE');
    expect(sql).toContain('auth.uid() = OLD.last_offer_by_user_id');
    expect(sql).toContain('NEW.last_offer_by_user_id := auth.uid()');
    expect(sql).not.toContain('BOOKING_REQUESTER_CANNOT_ACCEPT');
  });

  it('fills in older requests: an artist reply makes the artist the latest offerer', () => {
    const sql = readFileSync('drizzle/migrations/0007_latest_offer_recipient_can_accept.sql', 'utf8');
    expect(sql).toMatch(/WHEN br\.counter_offer IS NOT NULL THEN artist_owner\.user_id\s+ELSE br\.requested_by_user_id/);
  });
});
