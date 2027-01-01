import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { claimRequestSchema, firstError } from "@/lib/venueDirectory";

interface Props {
  listing: { id: string; name: string; address: string } | null;
  userId: string;
  userEmail: string;
  onClose: () => void;
}

const empty = { contact_name: "", role_at_venue: "", work_email: "", phone: "", evidence: "" };

const ClaimListingDialog = ({ listing, userId, userEmail, onClose }: Props) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (listing) {
      setForm({ ...empty, work_email: userEmail });
      setError(null);
    }
  }, [listing, userEmail]);

  const submit = useMutation({
    mutationFn: async () => {
      const parsed = claimRequestSchema.safeParse(form);
      if (!parsed.success) throw new Error(firstError(parsed.error));
      const { error: insertError } = await supabase.from("venue_listing_claims").insert({
        listing_id: listing!.id,
        user_id: userId,
        contact_name: parsed.data.contact_name,
        role_at_venue: parsed.data.role_at_venue,
        work_email: parsed.data.work_email,
        phone: parsed.data.phone || null,
        evidence: parsed.data.evidence,
      });
      if (insertError) {
        if (insertError.code === "23505") throw new Error("You already have a request waiting for this venue.");
        if (insertError.message?.includes("LISTING_NOT_CLAIMABLE")) throw new Error("This venue has already been claimed.");
        throw new Error("We couldn't send your request. Please try again.");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-listing-claims"] });
      queryClient.invalidateQueries({ queryKey: ["admin-listing-claims"] });
      toast({
        title: "Request sent",
        description: "We'll review it. The listing stays unclaimed until it's approved.",
      });
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const field = (key: keyof typeof empty) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  return (
    <Dialog open={!!listing} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-32px)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Claim {listing?.name}</DialogTitle>
          <DialogDescription>
            {listing?.address}. Only the owner or an authorised manager should claim a venue. We check every request
            before linking the listing to an account.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          noValidate
          onSubmit={(e) => { e.preventDefault(); setError(null); submit.mutate(); }}
        >
          <div className="grid gap-2">
            <Label htmlFor="claim-name">Your name</Label>
            <Input id="claim-name" autoComplete="name" maxLength={100} {...field("contact_name")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="claim-role">Your role at the venue</Label>
            <Input id="claim-role" placeholder="Owner, venue manager, entertainment booker" maxLength={100} {...field("role_at_venue")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="claim-email">Work email</Label>
            <Input id="claim-email" type="email" autoComplete="email" maxLength={255} {...field("work_email")} />
            <p className="text-xs text-muted-foreground">An address at the venue's own domain is the quickest to verify.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="claim-phone">Phone (optional)</Label>
            <Input id="claim-phone" type="tel" autoComplete="tel" placeholder="+61 4XX XXX XXX" maxLength={30} {...field("phone")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="claim-evidence">How can we confirm you represent this venue?</Label>
            <Textarea
              id="claim-evidence"
              rows={4}
              maxLength={1000}
              placeholder="For example: your name on the venue's website, a staff page, or a number at the venue we can call."
              {...field("evidence")}
            />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={submit.isPending}>
              {submit.isPending ? "Sending…" : "Send claim request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ClaimListingDialog;
