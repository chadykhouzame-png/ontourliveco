# Project decisions

- Public gig discovery reads only the explicit `approved_upcoming_gigs` projection; approval writes verify participant ownership in database functions, because booking records and private messages must never become public.

- Payout functions share error classification in `supabase/functions/_shared/payout-errors.ts`; permission and missing-account errors never authorize clearing or replacing a saved account, because inaccessible accounts may still hold funds.

- Rebranding must use shared semantic tokens and reusable presentation components while preserving existing routes, data, authentication and booking logic; this is a visual update, not a rebuild.

- Primary buttons use the `action` token pair (not `primary`, and never per-role `bg-artist`/`bg-venue`), so one colour passes contrast in both themes.
- Homepage product claims and FAQ live in `src/content/homeContent.ts`; `index.html` FAQ JSON-LD must match it (guarded by `src/test/homeContent.test.ts`), so page and search markup cannot drift.
- Homepage sections are shared from `src/components/home/HomeSections.tsx` by both the holding page and the full-site home, so the two never diverge.
- The public site-mode read in `useHoldingPage` uses a plain public request plus a cached last value, and non-landing routes are lazy-loaded, so the landing page never waits on session start-up.
