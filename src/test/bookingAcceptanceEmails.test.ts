import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const notificationFunction = readFileSync('supabase/functions/send-booking-notification/index.ts', 'utf8');
const template = readFileSync('supabase/functions/_shared/transactional-email-templates/booking-accepted.tsx', 'utf8');
const registry = readFileSync('supabase/functions/_shared/transactional-email-templates/registry.ts', 'utf8');
const artistDashboard = readFileSync('src/pages/ArtistDashboard.tsx', 'utf8');
const venueDashboard = readFileSync('src/pages/VenueDashboard.tsx', 'utf8');

describe('booking acceptance emails', () => {
  it('sends to the artist and venue independently and honours each email preference', () => {
    expect(notificationFunction).toContain("role: 'artist' as const");
    expect(notificationFunction).toContain("role: 'venue' as const");
    expect(notificationFunction).toContain("recipient.profile.email_notifications_enabled === false");
    expect(notificationFunction).toContain("sendTemplateEmail('booking-accepted', recipient.profile.email");
  });

  it('uses the accepted database booking and its calendar time fields', () => {
    expect(notificationFunction).toContain("type === 'accepted' && booking.status !== 'accepted'");
    expect(notificationFunction).toContain('requested_time,');
    expect(notificationFunction).toContain('end_time,');
    expect(notificationFunction).toContain("type === 'accepted' ? booking.requested_date : requested_date");
    expect(notificationFunction).toContain('fullDay: !booking.requested_time');
  });

  it('deduplicates retries per booking, recipient and acceptance event', () => {
    expect(notificationFunction).toContain('booking-accepted-${booking_request_id}-${recipient.role}-${booking.updated_at}');
  });

  it('links each recipient to their own calendar dashboard', () => {
    expect(notificationFunction).toContain('/artist/dashboard`');
    expect(notificationFunction).toContain('/venue/dashboard`');
    expect(template).toContain('Open my calendar');
    expect(template).toContain('It’s on your calendar.');
  });

  it('registers one branded template with both role-specific messages', () => {
    expect(registry).toContain("'booking-accepted': bookingAccepted");
    expect(template).toContain('your artist calendar');
    expect(template).toContain('your venue calendar');
    expect(template).toContain("currency: 'AUD'");
  });

  it('keeps every existing acceptance path connected to the notification function', () => {
    expect(artistDashboard).toContain("type: status,");
    expect(artistDashboard).toContain("status === 'accepted' || status === 'declined'");
    expect(venueDashboard.match(/type: 'accepted',/g)).toHaveLength(1);
    expect(venueDashboard).toContain('type: status,');
  });
});
