import { z } from "zod";

/** What a visitor can do with a directory listing. */
export type ClaimState = "claimed" | "sign_in" | "pending" | "can_claim";

export interface ListingForClaim {
  id: string;
  claim_status: string;
}

export interface OwnClaim {
  listing_id: string;
  status: string;
}

/**
 * A listing stays "Unclaimed" until an admin approves a request. Sending a
 * request never changes the listing: it only moves this visitor to "pending".
 */
export function getClaimState(
  listing: ListingForClaim,
  userId: string | null | undefined,
  ownClaims: OwnClaim[],
): ClaimState {
  if (listing.claim_status === "claimed") return "claimed";
  if (!userId) return "sign_in";
  const waiting = ownClaims.some((c) => c.listing_id === listing.id && c.status === "pending");
  return waiting ? "pending" : "can_claim";
}

export const claimRequestSchema = z.object({
  contact_name: z.string().trim().min(1, "Enter your name").max(100, "Keep this under 100 characters"),
  role_at_venue: z.string().trim().min(1, "Enter your role at the venue").max(100, "Keep this under 100 characters"),
  work_email: z.string().trim().email("Enter a valid email address").max(255, "Keep this under 255 characters"),
  phone: z
    .string()
    .trim()
    .max(30, "Keep this under 30 characters")
    .regex(/^[+\d][\d\s()-]*$/, "Use digits, spaces and + only")
    .optional()
    .or(z.literal("")),
  evidence: z
    .string()
    .trim()
    .min(10, "Tell us how we can confirm you represent this venue")
    .max(1000, "Keep this under 1,000 characters"),
});
export type ClaimRequestInput = z.infer<typeof claimRequestSchema>;

export const listingSchema = z.object({
  name: z.string().trim().min(1, "Enter the venue name").max(120, "Keep this under 120 characters"),
  address: z.string().trim().min(1, "Enter the address").max(200, "Keep this under 200 characters"),
  venue_type: z.enum(["bar", "club", "restaurant", "hotel", "rooftop", "lounge", "festival", "private_event", "other"]),
  website_url: z
    .string()
    .trim()
    .max(300, "Keep this under 300 characters")
    .regex(/^https?:\/\/\S+$/i, "Start the website with https://")
    .optional()
    .or(z.literal("")),
  source_note: z.string().trim().max(300, "Keep this under 300 characters").optional().or(z.literal("")),
});
export type ListingInput = z.infer<typeof listingSchema>;

/** Escape the characters that act as wildcards in a name search. */
export const escapeSearch = (value: string) => value.trim().slice(0, 80).replace(/[\\%_]/g, (c) => `\\${c}`);

export const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Check the form and try again";
