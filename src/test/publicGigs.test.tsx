import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addedGigSchema, gigVisibility } from '@/lib/publicGigs';
import BookingGigSharing from '@/components/gigs/BookingGigSharing';
const state = vi.hoisted(() => ({ artist: false, venue: false, calls: [] as any[] }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { artist_gig_approved: state.artist, venue_gig_approved: state.venue, status: 'accepted' }, error: null }) }) }) }),
  rpc: async (_name: string, args: any) => { state.calls.push(args); if (args.p_role === 'artist') state.artist = args.p_approved; else state.venue = args.p_approved; return { error: null }; },
} }));
const mount = (role: 'artist' | 'venue') => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><BookingGigSharing bookingId="booking-1" role={role} /></QueryClientProvider>);
beforeEach(() => { state.artist = false; state.venue = false; state.calls = []; });
describe('dual approval public gigs', () => {
  it('keeps a gig private when neither participant approves', () => expect(gigVisibility(false, false)).toBe('Private'));
  it('does not publish with only artist approval', () => expect(gigVisibility(true, false)).toBe('Waiting for venue approval'));
  it('does not publish with only venue approval', () => expect(gigVisibility(false, true)).toBe('Waiting for artist approval'));
  it('publishes only when both approve', () => expect(gigVisibility(true, true)).toBe('Public'));
  it('artist approval changes only the artist choice', async () => {
    mount('artist'); fireEvent.click(await screen.findByRole('button', { name: 'Approve public gig sharing' }));
    await screen.findByText('Waiting for venue approval'); expect(state.venue).toBe(false);
    expect(state.calls).toEqual([{ p_booking_id: 'booking-1', p_role: 'artist', p_approved: true }]);
  });
  it('venue approval makes a jointly approved gig public and withdrawal hides it', async () => {
    state.artist = true; mount('venue');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve public gig sharing' }));
    await screen.findByText('Public');
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw my sharing approval' }));
    await screen.findByText('Waiting for venue approval');
    await waitFor(() => expect(state.artist).toBe(true)); expect(state.venue).toBe(false);
  });
});
describe('artist-added show input', () => {
  const base = { venue_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', event_date: '2099-01-01', start_time: '23:00', end_time: '02:00', ticket_url: 'https://example.com/tickets' };
  it('allows an overnight gig', () => expect(addedGigSchema.safeParse(base).success).toBe(true));
  it('requires a registered venue', () => expect(addedGigSchema.safeParse({ ...base, venue_id: '' }).success).toBe(false));
  it('rejects past shows', () => expect(addedGigSchema.safeParse({ ...base, event_date: '2000-01-01' }).success).toBe(false));
  it('rejects unsafe ticket links', () => expect(addedGigSchema.safeParse({ ...base, ticket_url: 'javascript:alert(1)' }).success).toBe(false));
});
describe('database privacy contract', () => {
 const sql = readFileSync(join(process.cwd(), 'drizzle/migrations/0012_approved_public_gigs.sql'), 'utf8');
 it('public projection requires both approvals and confirmed status', () => { expect(sql).toContain("b.artist_gig_approved AND b.venue_gig_approved AND b.status = 'accepted'"); expect(sql).toContain('g.artist_approved AND g.venue_approved'); });
 it('does not expose fees or messages through the public projection', () => { const view = sql.slice(sql.indexOf('CREATE VIEW'), sql.indexOf('COMMENT ON VIEW')); expect(view).not.toMatch(/offer_amount|counter_offer|message|payment_|user_id|mobile|abn/); });
 it('resets sharing when booking time, date, status or participant changes', () => { expect(sql).toContain('NEW.requested_time IS DISTINCT FROM OLD.requested_time'); expect(sql).toContain('NEW.requested_date IS DISTINCT FROM OLD.requested_date'); expect(sql).toContain('NEW.status IS DISTINCT FROM OLD.status'); expect(sql).toContain('NEW.artist_gig_approved := false; NEW.venue_gig_approved := false;'); });
 it('rejects a participant changing the other approval', () => { expect(sql).toContain("RAISE EXCEPTION 'ARTIST_APPROVAL_ONLY'"); expect(sql).toContain("RAISE EXCEPTION 'VENUE_APPROVAL_ONLY'"); });
 it('added shows can only be read by their participants before approval', () => { expect(sql).toContain('CREATE POLICY "Participants read added shows"'); expect(sql).not.toContain('GRANT SELECT ON public.artist_added_gigs TO anon'); });
});
