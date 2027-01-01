import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getClaimState, claimRequestSchema } from "@/lib/venueDirectory";

const listing = { id: "l1", claim_status: "unclaimed" };

describe("claiming a directory listing", () => {
  it("asks signed-out visitors to sign in first", () => {
    expect(getClaimState(listing, null, [])).toBe("sign_in");
  });

  it("lets a signed-in person request an unclaimed listing", () => {
    expect(getClaimState(listing, "u1", [])).toBe("can_claim");
  });

  it("shows a request as waiting for approval, not as claimed", () => {
    expect(getClaimState(listing, "u1", [{ listing_id: "l1", status: "pending" }])).toBe("pending");
  });

  it("lets someone ask again after a declined request", () => {
    expect(getClaimState(listing, "u1", [{ listing_id: "l1", status: "rejected" }])).toBe("can_claim");
  });

  it("offers no claim on a listing an admin has already approved", () => {
    expect(getClaimState({ id: "l1", claim_status: "claimed" }, "u1", [])).toBe("claimed");
  });

  it("requires evidence of the connection to the venue", () => {
    const base = { contact_name: "Sam", role_at_venue: "Manager", work_email: "sam@example.com", phone: "" };
    expect(claimRequestSchema.safeParse({ ...base, evidence: "" }).success).toBe(false);
    expect(claimRequestSchema.safeParse({ ...base, evidence: "Email me at the venue's address" }).success).toBe(true);
  });
});

describe("claim approval in the database", () => {
  const sql = readFileSync(
    join(process.cwd(), "drizzle", "migrations", "0011_venue_directory_listings_and_claims.sql"),
    "utf8",
  );

  it("only lets people submit a waiting request for themselves", () => {
    const insert = sql.match(/CREATE POLICY "Members submit their own pending request"[^;]*;/)?.[0] ?? "";
    expect(insert).toContain("user_id = (select auth.uid())");
    expect(insert).toContain("status = 'pending'");
  });

  it("gives claimants no way to edit a request or a listing", () => {
    expect(sql).toContain("GRANT SELECT, INSERT ON public.venue_listing_claims TO authenticated;");
    expect(sql).not.toMatch(/CREATE POLICY[^;]*ON public\.venue_listing_claims\s+FOR (UPDATE|DELETE|ALL)/i);
  });

  it("makes the approval step admin-only", () => {
    const fn = sql.slice(sql.indexOf("FUNCTION public.review_venue_listing_claim"));
    expect(fn).toContain("RAISE EXCEPTION 'ADMIN_ONLY'");
    expect(sql).toContain("REVOKE EXECUTE ON FUNCTION public.review_venue_listing_claim(uuid, boolean, text) FROM public, anon;");
  });
});
