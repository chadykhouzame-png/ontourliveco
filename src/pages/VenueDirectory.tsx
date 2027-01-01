import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, ExternalLink, MapPin, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { BrandLockup } from "@/components/BrandLockup";
import { ThemeToggle } from "@/components/ThemeToggle";
import PageSeo from "@/components/PageSeo";
import ClaimListingDialog from "@/components/directory/ClaimListingDialog";
import { VENUE_TYPE_LABELS } from "@/types/database";
import { escapeSearch, getClaimState } from "@/lib/venueDirectory";

const PAGE_LIMIT = 200;
const COLUMNS = "id, name, address, area, city, venue_type, website_url, claim_status, claimed_venue_id";

const VenueDirectory = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [claiming, setClaiming] = useState<{ id: string; name: string; address: string } | null>(null);

  const listings = useQuery({
    queryKey: ["venue-directory", q],
    queryFn: async () => {
      let query = supabase
        .from("venue_listings")
        .select(COLUMNS)
        .eq("is_published", true)
        .eq("area", "Sydney CBD")
        .order("name")
        .order("id")
        .limit(PAGE_LIMIT);
      if (q.trim()) query = query.ilike("name", `%${escapeSearch(q)}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const myClaims = useQuery({
    queryKey: ["my-listing-claims", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("venue_listing_claims")
        .select("id, listing_id, status, admin_note")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const claims = myClaims.data ?? [];
  const rows = listings.data ?? [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageSeo
        title="Sydney CBD venue directory — On Tour Live"
        description="Bars, clubs and live-music venues in Sydney CBD. Unclaimed listings are not On Tour Live members; owners and managers can claim their venue."
        path="/directory"
      />
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-border/30 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLockup size="md" lazy={false} />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" className="gap-2" asChild>
              <Link to="/"><ArrowLeft className="h-4 w-4" /><span className="max-sm:sr-only">Back to Home</span></Link>
            </Button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-5 pb-20 pt-32 sm:px-6">
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">Sydney CBD</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">Venue directory</h1>
        <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
          A list of venues in Sydney CBD. A venue marked <strong className="text-foreground">Unclaimed</strong> has
          not joined On Tour Live and does not take bookings here. If you own or manage one, claim it and we'll
          verify you before linking it to your account.
        </p>

        <form
          role="search"
          className="relative mt-8 max-w-md"
          onSubmit={(e) => e.preventDefault()}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search venues by name"
            placeholder="Search venues by name"
            className="pl-9"
            maxLength={80}
            value={q}
            onChange={(e) =>
              setParams((prev) => {
                const next = new URLSearchParams(prev);
                if (e.target.value) next.set("q", e.target.value); else next.delete("q");
                return next;
              }, { replace: true })
            }
          />
        </form>

        {claims.some((c) => c.status !== "pending") && (
          <ul className="mt-6 space-y-2" aria-label="Your claim requests">
            {claims.filter((c) => c.status !== "pending").slice(0, 3).map((c) => (
              <li key={c.id} className="rounded-lg border border-border bg-card p-4 text-sm">
                {c.status === "approved" ? (
                  <>
                    Your claim was approved.{" "}
                    <Link to="/venue/setup" className="font-medium underline underline-offset-4">Complete your venue profile</Link>
                  </>
                ) : (
                  <>A claim request was declined{c.admin_note ? `: ${c.admin_note}` : "."}</>
                )}
              </li>
            ))}
          </ul>
        )}

        <section className="mt-8" aria-live="polite">
          {listings.isLoading ? (
            <p className="text-muted-foreground" role="status">Loading venues…</p>
          ) : listings.isError ? (
            <p role="alert" className="text-destructive">We couldn't load the directory. Please refresh and try again.</p>
          ) : rows.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 font-medium">{q ? "No venues match that name." : "No venues listed yet."}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {q ? "Try a shorter name." : "We're building this list. Check back soon."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <ul className="grid gap-4 sm:grid-cols-2">
                {rows.map((l) => {
                  const state = getClaimState(l, user?.id, claims);
                  return (
                    <li key={l.id}>
                      <Card className="h-full">
                        <CardContent className="flex h-full flex-col gap-3 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <h2 className="text-lg font-semibold leading-snug">{l.name}</h2>
                            {state === "claimed" ? (
                              <Badge className="shrink-0">Claimed</Badge>
                            ) : (
                              <Badge variant="outline" className="shrink-0">Unclaimed</Badge>
                            )}
                          </div>
                          <p className="flex items-start gap-2 text-sm text-muted-foreground">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            {l.address}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">{VENUE_TYPE_LABELS[l.venue_type]}</Badge>
                            {l.website_url && (
                              <a
                                href={l.website_url}
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                className="inline-flex items-center gap-1 text-sm underline underline-offset-4"
                              >
                                Website<ExternalLink className="h-3 w-3" aria-hidden="true" />
                                <span className="sr-only">(opens in a new tab)</span>
                              </a>
                            )}
                          </div>
                          <div className="mt-auto pt-2">
                            {state === "claimed" ? (
                              l.claimed_venue_id && user ? (
                                <Button variant="outline" size="sm" asChild>
                                  <Link to={`/venue/${l.claimed_venue_id}`}>View venue profile</Link>
                                </Button>
                              ) : (
                                <p className="text-sm text-muted-foreground">Managed by the venue on On Tour Live.</p>
                              )
                            ) : state === "pending" ? (
                              <p className="text-sm text-muted-foreground">Your claim request is waiting for review.</p>
                            ) : state === "sign_in" ? (
                              <Button variant="outline" size="sm" asChild>
                                <Link to="/join/venue" aria-label={`Sign in to claim ${l.name}`}>Sign in to claim this venue</Link>
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={`Claim ${l.name}`}
                                onClick={() => setClaiming({ id: l.id, name: l.name, address: l.address })}
                              >
                                Claim this venue
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ul>
              {rows.length === PAGE_LIMIT && (
                <p className="mt-6 text-sm text-muted-foreground">
                  Showing the first {PAGE_LIMIT} venues. Search by name to find a specific one.
                </p>
              )}
            </>
          )}
        </section>

        <p className="mt-10 text-sm text-muted-foreground">
          Listing details come from public information and may be out of date. To correct or remove a listing,
          email <a href="mailto:hello@ontour.live" className="underline underline-offset-4">hello@ontour.live</a>.
        </p>
      </main>

      {user && (
        <ClaimListingDialog
          listing={claiming}
          userId={user.id}
          userEmail={user.email ?? ""}
          onClose={() => setClaiming(null)}
        />
      )}
    </div>
  );
};

export default VenueDirectory;
