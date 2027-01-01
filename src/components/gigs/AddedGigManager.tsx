import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { addedGigSchema, gigVisibility } from '@/lib/publicGigs';
import { escapeSearch } from '@/lib/venueDirectory';
import { formatSlot } from '@/lib/bookingSlots';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

function AddGigDialog({ artistId, open, onOpenChange }: { artistId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<{ id: string; venue_name: string; city: string } | null>(null);
  const [date, setDate] = useState(''), [start, setStart] = useState(''), [end, setEnd] = useState(''), [ticket, setTicket] = useState('');
  const [consent, setConsent] = useState(false), [error, setError] = useState('');
  const venues = useQuery({ queryKey: ['gig-venue-options', search], enabled: open && search.trim().length >= 2, queryFn: async () => {
    const { data, error } = await supabase.from('venues').select('id, venue_name, city').eq('is_profile_complete', true).ilike('venue_name', `%${escapeSearch(search)}%`).order('venue_name').order('id').limit(20);
    if (error) throw error; return data ?? [];
  }});
  const submit = useMutation({ mutationFn: async () => {
    const parsed = addedGigSchema.safeParse({ venue_id: selected?.id ?? '', event_date: date, start_time: start, end_time: end, ticket_url: ticket });
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    if (!consent) throw new Error('Approve sharing before submitting this show.');
    const { error } = await supabase.rpc('submit_artist_gig', { p_artist_id: artistId, p_venue_id: parsed.data.venue_id, p_date: parsed.data.event_date, p_start: parsed.data.start_time, p_end: parsed.data.end_time || null, p_ticket_url: parsed.data.ticket_url || null });
    if (error) throw new Error(error.message.includes('USE_BOOKING_SHARING') ? 'This is already a confirmed booking. Use Public gig sharing in Booking Details.' : error.message.includes('SHOW_ALREADY_ADDED') ? 'You already added this show.' : 'Could not submit the show. Check the details and retry.');
  }, onSuccess: async () => { await client.invalidateQueries({ queryKey: ['added-gigs'] }); toast({ title: 'Show submitted', description: 'It stays private until the venue approves sharing.' }); onOpenChange(false); }, onError: (e: Error) => setError(e.message) });
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>Add a show</DialogTitle><DialogDescription>For gigs arranged outside On Tour. Choose a registered venue; its manager must approve before the show is public. This does not create a booking or reserve availability.</DialogDescription>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); setError(''); submit.mutate(); }}>
      <div className="space-y-2"><Label htmlFor="show-venue">Find venue</Label><Input id="show-venue" value={search} maxLength={80} placeholder="Type at least two letters" onChange={e => { setSearch(e.target.value); setSelected(null); }} />
        {search.trim().length >= 2 && !selected && (venues.isLoading ? <p role="status">Finding venues…</p> : venues.isError ? <p role="alert">Could not find venues. Try again.</p> : <div className="max-h-40 space-y-1 overflow-y-auto">{venues.data?.length ? venues.data.map(v => <Button type="button" key={v.id} variant="outline" className="h-auto w-full justify-start whitespace-normal py-2 text-left" onClick={() => setSelected(v)}>{v.venue_name} · {v.city}</Button>) : <p className="text-sm text-muted-foreground">No matching registered venues. The venue needs an On Tour profile to approve your show.</p>}<p className="text-xs text-muted-foreground">Up to 20 matches. Type more of the name to narrow the list.</p></div>)}
        {selected && <p className="text-sm font-medium">Selected: {selected.venue_name} · {selected.city}</p>}
      </div>
      <div className="space-y-2"><Label htmlFor="show-date">Show date</Label><Input id="show-date" type="date" min={format(new Date(), 'yyyy-MM-dd')} value={date} onChange={e => setDate(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="show-start">Start time</Label><Input id="show-start" type="time" value={start} onChange={e => setStart(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="show-end">End time (optional)</Label><Input id="show-end" type="time" value={end} onChange={e => setEnd(e.target.value)} /></div></div>
      <p className="text-xs text-muted-foreground">Use venue local time. An end time earlier than the start means the following day.</p>
      <div className="space-y-2"><Label htmlFor="show-ticket">Ticket link (optional)</Label><Input id="show-ticket" type="url" value={ticket} placeholder="https://" maxLength={500} onChange={e => setTicket(e.target.value)} /></div>
      <div className="flex items-start gap-3"><Checkbox id="show-consent" checked={consent} onCheckedChange={v => setConsent(v === true)} /><Label htmlFor="show-consent" className="text-sm leading-relaxed">I approve sharing my artist name, venue, city, date, times and ticket link once the venue also approves.</Label></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={submit.isPending}>{submit.isPending ? 'Submitting…' : 'Submit for venue approval'}</Button></div>
    </form>
  </DialogContent></Dialog>;
}

export default function AddedGigManager({ ownerId, role }: { ownerId?: string; role: 'artist' | 'venue' }) {
  const [open, setOpen] = useState(false), [page, setPage] = useState(0);
  const client = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ['added-gigs', ownerId, role, page], enabled: !!ownerId, queryFn: async () => {
    const { data, error, count } = await supabase.from('artist_added_gigs').select('*, artist:artists(artist_name), venue:venues(venue_name, city)', { count: 'exact' }).eq(role === 'artist' ? 'artist_id' : 'venue_id', ownerId!).gte('event_date', format(new Date(), 'yyyy-MM-dd')).order('event_date').order('id').range(page * 10, page * 10 + 9);
    if (error) throw error; return { rows: data ?? [], count: count ?? 0 };
  }});
  const save = useMutation({ mutationFn: async ({ id, approved }: { id: string; approved: boolean }) => { const { error } = await supabase.rpc('set_added_gig_approval', { p_gig_id: id, p_role: role, p_approved: approved }); if (error) throw error; }, onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['added-gigs'] }), client.invalidateQueries({ queryKey: ['public-gigs'] })]); }, onError: () => toast({ title: 'Could not change show sharing', description: 'Please retry. Your choice was not saved.', variant: 'destructive' }) });
  if (!ownerId) return null;
  return <Card className="mb-6"><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle>Public shows</CardTitle><div className="flex gap-2"><Button size="sm" variant="outline" asChild><Link to="/gigs">Browse What’s on</Link></Button>{role === 'artist' && <Button size="sm" onClick={() => setOpen(true)}>Add a show</Button>}</div></div><p className="text-sm text-muted-foreground">Share confirmed On Tour gigs from Booking Details. Artist-added shows below also need both participants’ approval.</p></CardHeader><CardContent>
    {query.isLoading ? <p role="status">Loading your shows…</p> : query.isError ? <><p role="alert">Could not load your shows.</p><Button variant="outline" onClick={() => query.refetch()}>Retry shows</Button></> : !query.data?.rows.length ? <p className="text-sm text-muted-foreground">No artist-added upcoming shows.</p> : <ul className="space-y-3">{query.data.rows.map(g => { const mine = role === 'artist' ? g.artist_approved : g.venue_approved; return <li key={g.id} className="space-y-2 rounded-lg border border-border p-4"><h3 className="font-medium">{g.artist?.artist_name} at {g.venue?.venue_name}</h3><p className="text-sm text-muted-foreground">{format(parseISO(g.event_date), 'EEE d MMM yyyy')} · {formatSlot(g.start_time, g.end_time)} · {g.venue?.city}</p>{g.ticket_url && <p className="break-all text-sm">Ticket link: {g.ticket_url}</p>}<p className="text-sm" aria-live="polite">{gigVisibility(g.artist_approved, g.venue_approved)}</p><Button size="sm" variant={mine ? 'outline' : 'default'} disabled={save.isPending} onClick={() => save.mutate({ id: g.id, approved: !mine })}>{mine ? 'Withdraw my sharing approval' : 'Approve public show'}</Button></li>; })}</ul>}
    {(page > 0 || (query.data?.count ?? 0) > 10) && <div className="mt-4 flex gap-2"><Button variant="outline" size="sm" disabled={!page} onClick={() => setPage(p => p - 1)}>Previous shows</Button><Button variant="outline" size="sm" disabled={(page + 1) * 10 >= (query.data?.count ?? 0)} onClick={() => setPage(p => p + 1)}>Next shows</Button></div>}
    {open && role === 'artist' && <AddGigDialog artistId={ownerId} open={open} onOpenChange={setOpen} />}
  </CardContent></Card>;
}
