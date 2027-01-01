import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { CalendarDays, MapPin, ExternalLink } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatSlot } from '@/lib/bookingSlots';
import type { Database } from '@/integrations/supabase/types';
type Gig = Database['public']['Views']['approved_upcoming_gigs']['Row'];
export default function GigCard({ gig }: { gig: Gig }) {
  return <Card className="h-full"><CardContent className="flex h-full flex-col gap-3 p-5">
    <p className="flex items-center gap-2 text-sm font-medium text-primary"><CalendarDays className="h-4 w-4" aria-hidden="true" />{gig.event_date && format(parseISO(gig.event_date), 'EEE d MMM yyyy')}</p>
    <h2 className="text-xl font-semibold">{gig.artist_name}</h2>
    <p className="font-medium">{gig.venue_name}</p>
    <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" aria-hidden="true" />{gig.city}</p>
    <p className="text-sm text-muted-foreground">{gig.start_time ? formatSlot(gig.start_time, gig.end_time) : 'Time to be announced'} · Venue local time</p>
    <p className="text-xs text-muted-foreground">{gig.source === 'booking' ? 'Confirmed booking · Shared by artist and venue' : 'Artist-added show · Approved by venue'}</p>
    <div className="mt-auto flex flex-wrap gap-2 pt-3"><Button variant="outline" size="sm" asChild><Link to={`/artist/${gig.artist_id}`}>View artist</Link></Button>
      {gig.ticket_url?.startsWith('https://') && <Button size="sm" asChild><a href={gig.ticket_url} target="_blank" rel="noopener noreferrer">Tickets<ExternalLink className="h-3 w-3" /><span className="sr-only">(opens in a new tab)</span></a></Button>}
    </div>
  </CardContent></Card>;
}
