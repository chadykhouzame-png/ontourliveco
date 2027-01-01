import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Eye, EyeOff, Trash2, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { VENUE_TYPE_LABELS, type VenueType } from "@/types/database";
import { escapeSearch, firstError, listingSchema } from "@/lib/venueDirectory";

const emptyListing = { name: "", address: "", venue_type: "bar" as VenueType, website_url: "", source_note: "" };
const LIST_LIMIT = 100;

const AdminVenueDirectory = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyListing);
  const [formError, setFormError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-listing-claims"] });
    queryClient.invalidateQueries({ queryKey: ["admin-venue-listings"] });
    queryClient.invalidateQueries({ queryKey: ["venue-directory"] });
  };

  const claims = useQuery({
    queryKey: ["admin-listing-claims"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("venue_listing_claims")
        .select("id, contact_name, role_at_venue, work_email, phone, evidence, created_at, user_id, venue_listings(name, address)")
        .eq("status", "pending")
        .order("created_at")
        .order("id")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const listings = useQuery({
    queryKey: ["admin-venue-listings", search],
    queryFn: async () => {
      let query = supabase
        .from("venue_listings")
        .select("id, name, address, venue_type, claim_status, is_published, source_note", { count: "exact" })
        .order("name")
        .order("id")
        .limit(LIST_LIMIT);
      if (search.trim()) query = query.ilike("name", `%${escapeSearch(search)}%`);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data, count: count ?? data.length };
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, approve }: { id: string; approve: boolean }) => {
      const { error } = await supabase.rpc("review_venue_listing_claim", {
        p_claim_id: id,
        p_approve: approve,
        p_note: notes[id]?.trim() || undefined,
      });
      if (error) throw error;
      return approve;
    },
    onSuccess: (approve) => {
      refresh();
      toast({
        title: approve ? "Claim approved" : "Claim declined",
        description: approve ? "The listing is now linked to that account." : "The listing stays unclaimed.",
      });
    },
    onError: (e: Error) =>
      toast({
        variant: "destructive",
        title: "Couldn't save the decision",
        description: e.message?.includes("LISTING_ALREADY_CLAIMED")
          ? "This listing has already been claimed."
          : "Please refresh and try again.",
      }),
  });

  const addListing = useMutation({
    mutationFn: async () => {
      const parsed = listingSchema.safeParse(form);
      if (!parsed.success) throw new Error(firstError(parsed.error));
      const { error } = await supabase.from("venue_listings").insert({
        name: parsed.data.name,
        address: parsed.data.address,
        venue_type: parsed.data.venue_type,
        website_url: parsed.data.website_url || null,
        source_note: parsed.data.source_note || null,
      });
      if (error) {
        throw new Error(error.code === "23505" ? "A listing with this name and address already exists." : "Couldn't add the listing. Please try again.");
      }
    },
    onSuccess: () => {
      setForm(emptyListing);
      refresh();
      toast({ title: "Listing added", description: "It appears in the directory as unclaimed." });
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const setPublished = useMutation({
    mutationFn: async ({ id, is_published }: { id: string; is_published: boolean }) => {
      const { error } = await supabase.from("venue_listings").update({ is_published }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast({ variant: "destructive", title: "Couldn't update the listing" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("venue_listings").delete().eq("id", id).eq("claim_status", "unclaimed");
      if (error) throw error;
    },
    onSuccess: () => { refresh(); toast({ title: "Listing removed" }); },
    onError: () => toast({ variant: "destructive", title: "Couldn't remove the listing" }),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Claim requests</CardTitle>
          <CardDescription>
            Check each person really represents the venue before approving. Approval links the listing to their account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {claims.isLoading ? (
            <p className="text-sm text-muted-foreground" role="status">Loading requests…</p>
          ) : claims.isError ? (
            <p className="text-sm text-destructive" role="alert">Couldn't load claim requests.</p>
          ) : claims.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No claim requests waiting.</p>
          ) : (
            claims.data.map((c) => (
              <div key={c.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{c.venue_listings?.name}</h3>
                  <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("en-AU")}</span>
                </div>
                <p className="text-sm text-muted-foreground">{c.venue_listings?.address}</p>
                <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                  <div><dt className="inline text-muted-foreground">Name: </dt><dd className="inline">{c.contact_name}</dd></div>
                  <div><dt className="inline text-muted-foreground">Role: </dt><dd className="inline">{c.role_at_venue}</dd></div>
                  <div><dt className="inline text-muted-foreground">Email: </dt><dd className="inline break-all">{c.work_email}</dd></div>
                  <div><dt className="inline text-muted-foreground">Phone: </dt><dd className="inline">{c.phone || "Not given"}</dd></div>
                </dl>
                <p className="mt-3 whitespace-pre-wrap text-sm">{c.evidence}</p>
                <div className="mt-3 grid gap-2">
                  <Label htmlFor={`note-${c.id}`}>Note to the claimant (optional)</Label>
                  <Input
                    id={`note-${c.id}`}
                    maxLength={500}
                    value={notes[c.id] ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: c.id, approve: true })}>
                    <CheckCircle className="mr-1 h-4 w-4" />Approve claim
                  </Button>
                  <Button size="sm" variant="destructive" disabled={review.isPending} onClick={() => review.mutate({ id: c.id, approve: false })}>
                    <XCircle className="mr-1 h-4 w-4" />Decline
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add a venue listing</CardTitle>
          <CardDescription>New listings appear in the Sydney CBD directory as unclaimed.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            noValidate
            onSubmit={(e) => { e.preventDefault(); setFormError(null); addListing.mutate(); }}
          >
            <div className="grid gap-2">
              <Label htmlFor="listing-name">Venue name</Label>
              <Input id="listing-name" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="listing-type">Venue type</Label>
              <Select value={form.venue_type} onValueChange={(v) => setForm({ ...form, venue_type: v as VenueType })}>
                <SelectTrigger id="listing-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(VENUE_TYPE_LABELS) as VenueType[]).map((t) => (
                    <SelectItem key={t} value={t}>{VENUE_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="listing-address">Address</Label>
              <Input id="listing-address" maxLength={200} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="listing-website">Website (optional)</Label>
              <Input id="listing-website" type="url" placeholder="https://" maxLength={300} value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="listing-source">Source of the details (not shown on the directory page)</Label>
              <Textarea id="listing-source" rows={1} maxLength={300} value={form.source_note} onChange={(e) => setForm({ ...form, source_note: e.target.value })} />
            </div>
            {formError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{formError}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={addListing.isPending}>{addListing.isPending ? "Adding…" : "Add listing"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Listings{listings.data ? ` (${listings.data.count})` : ""}</CardTitle>
          <CardDescription>Hide a listing to take it off the public directory. Claimed listings can't be removed here.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            type="search"
            aria-label="Search listings by name"
            placeholder="Search listings by name"
            className="max-w-sm"
            maxLength={80}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {listings.isLoading ? (
            <p className="text-sm text-muted-foreground" role="status">Loading listings…</p>
          ) : listings.isError ? (
            <p className="text-sm text-destructive" role="alert">Couldn't load listings.</p>
          ) : listings.data.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No listings yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {listings.data.rows.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="font-medium">
                      {l.name}{" "}
                      <Badge variant={l.claim_status === "claimed" ? "default" : "outline"} className="ml-1">
                        {l.claim_status === "claimed" ? "Claimed" : "Unclaimed"}
                      </Badge>
                      {!l.is_published && <Badge variant="secondary" className="ml-1">Hidden</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground">{VENUE_TYPE_LABELS[l.venue_type]} · {l.address}</p>
                    {l.source_note && <p className="text-xs text-muted-foreground">Source: {l.source_note}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`${l.is_published ? "Hide" : "Show"} ${l.name}`}
                      disabled={setPublished.isPending}
                      onClick={() => setPublished.mutate({ id: l.id, is_published: !l.is_published })}
                    >
                      {l.is_published ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                      {l.is_published ? "Hide" : "Show"}
                    </Button>
                    {l.claim_status === "unclaimed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Remove ${l.name}`}
                        disabled={remove.isPending}
                        onClick={() => { if (window.confirm(`Remove ${l.name} from the directory?`)) remove.mutate(l.id); }}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />Remove
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {listings.data && listings.data.count > listings.data.rows.length && (
            <p className="text-sm text-muted-foreground">Showing the first {LIST_LIMIT}. Search by name to find others.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminVenueDirectory;
