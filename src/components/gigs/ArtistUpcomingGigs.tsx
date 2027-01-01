import { Link } from 'react-router-dom';
import { usePublicGigs } from '@/hooks/usePublicGigs';
import GigCard from './GigCard';
export default function ArtistUpcomingGigs({ artistId }: { artistId: string }) {
  const query = usePublicGigs({ artistId });
  return <section className="space-y-4" aria-label="Upcoming public gigs"><h2 className="text-xl font-semibold">Upcoming gigs</h2>
    <p className="text-sm text-muted-foreground">Shows the artist and venue have both approved for sharing. Private bookings are not listed.</p>
    {query.isLoading ? <p role="status">Loading upcoming gigs…</p> : query.isError ? <p role="alert">Could not load upcoming gigs.</p> : !query.data?.rows.length ? <p className="text-sm text-muted-foreground">No public upcoming gigs yet.</p> : <ul className="grid gap-4 sm:grid-cols-2">{query.data.rows.map(g => <li key={g.id}><GigCard gig={g} /></li>)}</ul>}
    <Link to={`/gigs?artist=${encodeURIComponent(query.data?.rows[0]?.artist_name ?? '')}`} className="text-sm underline underline-offset-4">Browse What’s on</Link>
  </section>;
}
