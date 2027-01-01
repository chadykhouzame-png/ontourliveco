import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { gigVisibility } from '@/lib/publicGigs';

export default function BookingGigSharing({ bookingId, role }: { bookingId: string; role: 'artist' | 'venue' }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({
    queryKey: ['booking-gig-sharing', bookingId],
    queryFn: async () => {
      const { data, error } = await supabase.from('booking_requests').select('artist_gig_approved, venue_gig_approved, status').eq('id', bookingId).single();
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (approved: boolean) => {
      const { error } = await supabase.rpc('set_booking_gig_approval', { p_booking_id: bookingId, p_role: role, p_approved: approved });
      if (error) throw error;
    },
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['booking-gig-sharing', bookingId] }), client.invalidateQueries({ queryKey: ['public-gigs'] })]); },
    onError: () => toast({ title: 'Could not change gig sharing', description: 'Your choice was not saved. Please retry.', variant: 'destructive' }),
  });
  const row = query.data;
  const approved = role === 'artist' ? row?.artist_gig_approved : row?.venue_gig_approved;
  return <section aria-label="Public gig sharing" className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
    <h3 className="font-semibold">Public gig sharing</h3>
    <p className="text-sm text-muted-foreground">Share the artist, venue, city, date and times on What’s on. Both participants must approve. Fees and messages stay private. Either person can withdraw.</p>
    {query.isLoading ? <p role="status">Loading sharing choices…</p> : query.isError ? <><p role="alert">Could not load sharing choices.</p><Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry sharing check</Button></> : row && <>
      <p className="text-sm" aria-live="polite">{gigVisibility(row.artist_gig_approved, row.venue_gig_approved)}</p>
      <p className="text-xs text-muted-foreground">Artist: {row.artist_gig_approved ? 'Approved' : 'Not approved'} · Venue: {row.venue_gig_approved ? 'Approved' : 'Not approved'}</p>
      <Button size="sm" variant={approved ? 'outline' : 'default'} disabled={save.isPending || (!approved && row.status !== 'accepted')} onClick={() => save.mutate(!approved)}>{save.isPending ? 'Saving…' : approved ? 'Withdraw my sharing approval' : 'Approve public gig sharing'}</Button>
    </>}
  </section>;
}
