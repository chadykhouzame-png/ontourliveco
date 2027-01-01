import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, ArrowLeft } from 'lucide-react';
import { usePublicGigs, GIG_PAGE_SIZE } from '@/hooks/usePublicGigs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BrandLockup } from '@/components/BrandLockup';
import { ThemeToggle } from '@/components/ThemeToggle';
import PageSeo from '@/components/PageSeo';
import GigCard from '@/components/gigs/GigCard';
export default function WhatsOn() {
  const [params, setParams] = useSearchParams();
  const city = params.get('city') ?? '', artist = params.get('artist') ?? '';
  const rawDate = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && Number.isFinite(Date.parse(rawDate)) ? rawDate : '';
  const page = Math.max(0, Math.min(10000, Number.parseInt(params.get('page') ?? '0') || 0));
  const query = usePublicGigs({ city, artist, date, page });
  const update = (key: string, value: string) => setParams(prev => { const next = new URLSearchParams(prev); value ? next.set(key, value) : next.delete(key); if (key !== 'page') next.delete('page'); return next; }, { replace: true });
  return <div className="min-h-screen bg-background text-foreground">
    <PageSeo title="What’s on — Upcoming gigs | On Tour Live" description="Discover upcoming DJ and live-music gigs by city, date and artist. Shows are shared with artist and venue approval." path="/gigs" />
    <header className="border-b border-border bg-background/80"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5"><BrandLockup size="md" /><div className="flex items-center gap-2"><ThemeToggle /><Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft aria-hidden="true" /><span className="max-sm:sr-only">Back to Home</span></Link></Button></div></div></header>
    <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <p className="text-sm uppercase tracking-widest text-muted-foreground">Live music. Your city.</p><h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">What’s on</h1>
      <p className="mt-5 max-w-2xl text-muted-foreground">Find your next night out—or see where a DJ is playing before you book them. Only shows approved by both artist and venue appear here.</p>
      <form role="search" className="mt-8 grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-3" onSubmit={e => e.preventDefault()}>
        <div className="space-y-2"><Label htmlFor="gig-city">City</Label><Input id="gig-city" placeholder="e.g. Sydney" value={city} maxLength={80} onChange={e => update('city', e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="gig-date">Date</Label><Input id="gig-date" type="date" value={date} onChange={e => update('date', e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="gig-artist">Artist</Label><Input id="gig-artist" placeholder="Artist name" value={artist} maxLength={80} onChange={e => update('artist', e.target.value)} /></div>
      </form>
      {(city || artist || date) && <Button variant="ghost" size="sm" className="mt-3" onClick={() => setParams({})}>Clear filters</Button>}
      <section className="mt-8" aria-label="Upcoming gigs" aria-live="polite">
        {query.isLoading ? <p role="status">Loading gigs…</p> : query.isError ? <div role="alert"><p>We couldn’t load gigs. Please try again.</p><Button variant="outline" className="mt-3" onClick={() => query.refetch()}>Retry loading gigs</Button></div> : !query.data?.rows.length ? <div className="rounded-xl border border-border bg-card px-6 py-12 text-center"><CalendarDays className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">{city || artist || date ? 'No gigs match these filters.' : 'No public gigs announced yet.'}</h2><p className="mt-2 text-sm text-muted-foreground">{city || artist || date ? 'Try another city, date or artist.' : 'Artists and venues can share confirmed gigs from Booking Details. Artists can also submit a show for their venue to approve.'}</p></div> : <><p className="mb-4 text-sm text-muted-foreground">{query.data.count} upcoming {query.data.count === 1 ? 'gig' : 'gigs'}</p><ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{query.data.rows.map(g => <li key={g.id}><GigCard gig={g} /></li>)}</ul></>}
        {(page > 0 || (query.data?.count ?? 0) > GIG_PAGE_SIZE) && <nav aria-label="Gig pages" className="mt-6 flex items-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => update('page', String(page - 1))}>Previous</Button><span className="text-sm">Page {page + 1}</span><Button variant="outline" disabled={!query.data || (page + 1) * GIG_PAGE_SIZE >= query.data.count} onClick={() => update('page', String(page + 1))}>Next</Button></nav>}
      </section>
      <p className="mt-8 text-sm text-muted-foreground">Times are local to the venue. A public gig listing does not mean the artist is free to book at that time.</p>
    </main>
  </div>;
}
