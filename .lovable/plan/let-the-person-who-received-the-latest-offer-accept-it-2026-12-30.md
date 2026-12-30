# Let the person who received the latest offer accept it

## What is wrong today

Confirmed in the current app and database:

- A venue sends a request at A$800. The artist replies with A$1,200.
- The venue now sees "You sent this request. Waiting for the artist to respond." and has no Accept button, even though the artist has already responded.
- The venue can only type the same A$1,200 back as a new offer and wait for the artist to accept it. After five rounds that is no longer possible, and the screen tells the venue to "accept the artist's counter-offer", which it cannot do.
- The same happens to an artist who sent a request and received a revised offer from the venue.
- Two pending requests are in this state right now (venue offers of A$800 and A$400 with artist replies of A$1,200 and A$550).

## Why I am asking first

This changes a rule you asked for earlier: "only the other party should be able to accept". I applied it as "the person who started the request can never accept, even after a counter-offer". The proposal below keeps the purpose of your rule, nobody can accept their own offer, but applies it to the latest offer instead of to whoever started the request.

## New rule

- Whoever made the most recent offer cannot accept it.
- The other participant can accept it.
- A brand-new request works exactly as today: the sender cannot accept, the receiver can.
- Once the other side replies with a different price, the original sender can accept that price.
- Only the artist and venue on the request can ever accept, as today.

## What changes

1. Each booking request records who made the latest offer. It is set automatically by the database whenever the offer or counter-offer amount changes, so it cannot be faked from the browser.
2. The database's acceptance check compares the person accepting with the person who made the latest offer, instead of with the person who started the request.
3. Both dashboards (list and booking details) show Accept to the person who received the latest offer, and show the waiting message only to the person who made it. The message becomes "You made the latest offer. Waiting for the venue/artist to respond."
4. The five-round limit message stays correct, because accepting the other side's last offer is possible again.
5. Existing requests are filled in: where the artist has replied with a price, the artist is recorded as the latest offerer; otherwise the original sender is.

## Checks

- Automated tests for the rule: new request, artist reply, venue revised offer, in both directions, plus older requests.
- Temporary requests in the preview for both directions, confirming the right person sees Accept and the database refuses the wrong one. Temporary requests are removed afterwards; no emails or payments.

## Technical details

- Additive migration: `booking_requests.last_offer_by_user_id uuid`, backfilled (`counter_offer IS NOT NULL` → artist owner, else `requested_by_user_id`), then NOT NULL. `booking_negotiations` is not used as the source because its insert policy lets either participant write any `actor_type`.
- `enforce_booking_request_recipient_acceptance`: on INSERT set `last_offer_by_user_id := requested_by_user_id`; on UPDATE by a signed-in user, when `offer_amount` or `counter_offer` changes set it to `auth.uid()` and otherwise forbid changing it; on transition to `accepted` raise `BOOKING_OFFERER_CANNOT_ACCEPT` when `auth.uid() = last_offer_by_user_id`, and keep the participant check. `requested_by_user_id` stays immutable.
- `src/lib/bookingAcceptance.ts`: `canAcceptBookingRequest` and a new `isLatestOfferer` read `last_offer_by_user_id`; `BookingRequest` type and `errorHandler` wording updated.
- `VenueDashboard.tsx` (`handleAcceptCounterOffer`, `handleUpdateBookingStatus`, list and detail actions) and `ArtistDashboard.tsx` (`handleUpdateRequestStatus`, list and detail actions) updated together; local state sets `last_offer_by_user_id` after an offer update so buttons switch immediately.
- `src/test/bookingAcceptance.test.ts` extended; project memory for the booking rule updated.
