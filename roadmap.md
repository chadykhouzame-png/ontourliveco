# Current work

- [x] Add safe, actionable payout-connection failures and retry checks across artist payout panels and all four payout functions; never clear or replace a saved account after a permission error.
- [ ] Complete payout recovery verification and resolve the open Project monitoring finding: waiting for Stripe Connect account-read permission on the current connection. Any account replacement must wait until account ownership and existing funds/payment history can be verified.

- [x] Verified a genuine zero-value live Stripe event marked only an isolated temporary booking paid and appeared as processed in Admin → Webhooks; temporary database records were removed.
- [x] Stripe Tax: Sydney head office and Australian GST registration are active; Professional Services GST-exclusive booking checkout and pre-tax reconciliation are deployed. Configuration was validated with an uncompleted £0 live checkout; no card or real booking was charged.
- [ ] Verify A$100 plus Australian GST calculates as A$10 GST and A$110 total; live preview declined to avoid Stripe Tax usage fees; waiting for a free test-mode connection.
- [x] Review refinements: simplified homepage, travel/city/date lead message, logo on all pages, violet primary buttons, First/Last name on venue waitlist, international phone format, branded app previews, working/testing/planned feature status, landing page no longer waits on account start-up.
- [ ] Publish the refinements to the live site (waiting on the user's go-ahead).
- [x] Set booking checkout, payment labels, notifications and examples to AUD/A$; deployed the payment and notification functions and verified representative desktop/mobile labels.
- [x] Calendars: monthly calendar on artist and venue dashboards, start/end times on bookings, overlap prevention in the database, booked times on artist profiles; verified with temporary bookings that were removed.
- [x] Send branded booking-accepted emails to both artist and venue with date, time and calendar links; preserve acceptance logic and email opt-outs.
- [x] Calendar management: mark days/times unavailable (private note, visible to others as unavailable only), act on bookings from the calendar, clash warnings on waiting requests, calendar-file download, post/fill/withdraw open slots from a day; checked in the preview with temporary bookings that were removed.

- [x] Landing-page creative refinement: minimal sticky early-access header, preserved split photos, concise explanation, labeled conceptual search/travel/calendar previews, accessible Artist/Venue form and final CTA; 281 tests passed and desktop/tablet/mobile browser checks. Signup outcomes used isolated responses; live records unchanged and no real confirmation emails sent.

- [x] Artist booking conditions (cancellation notice, deposit, refundable, late-cancellation choice), private business details with ABN, conditions shown to venues before booking and on each request, automatic invoice with PDF on acceptance; checked in the preview with a temporary booking that was removed.
- [x] Deposit-then-balance payment step built and deployed; button and recording checked with a simulated deposit, no real card payment run.
- [ ] Decide how GST is charged: checkout adds GST to every booking, invoices only for GST-registered artists (waiting on the user / their accountant).
- [ ] Automatic refunds on cancellation and balance reminders (not built; waiting on the user).

- [x] Sydney CBD venue directory at /directory: unclaimed/claimed labels, claim-request form for signed-in people, admin Directory tab to add/hide/remove listings and approve or decline claims; checked in the preview with a temporary listing that was removed.
- [ ] Fill the directory with real venues: review list of 274 Sydney CBD licensed venues (NSW Government premises list, 1 Dec 2026) is in Files as sydney-cbd-venues-for-review.xlsx; load only the rows the user approves, then link the directory from the homepage. Claim decisions are not emailed to claimants yet.

- [x] Approved public gigs: both booking participants control sharing; expose only date/time, artist, venue and city, hide cancelled gigs and revoke on withdrawal.
- [x] In-app What's on page with city/date/artist filters, approved upcoming gigs on artist profiles, and artist-added shows requiring venue approval.
- [x] Check privacy, approval, withdrawal, filtering and artist-added shows in tests and the running app: 337 tests passed; signed-in artist/venue and signed-out mobile checks passed, temporary booking and show removed. Frontend remains preview-only until published.
