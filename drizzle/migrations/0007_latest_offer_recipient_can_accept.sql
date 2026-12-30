ALTER TABLE public.booking_requests
  ADD COLUMN last_offer_by_user_id uuid;

UPDATE public.booking_requests AS br
SET last_offer_by_user_id = CASE
  WHEN br.counter_offer IS NOT NULL THEN artist_owner.user_id
  ELSE br.requested_by_user_id
END
FROM public.artists AS artist_owner
WHERE artist_owner.id = br.artist_id
  AND br.last_offer_by_user_id IS NULL;

UPDATE public.booking_requests
SET last_offer_by_user_id = requested_by_user_id
WHERE last_offer_by_user_id IS NULL;

ALTER TABLE public.booking_requests
  ALTER COLUMN last_offer_by_user_id SET NOT NULL;

COMMENT ON COLUMN public.booking_requests.last_offer_by_user_id IS
  'Account that made the most recent offer or counter-offer; maintained by trigger. Only the other participating account may accept.';

COMMENT ON COLUMN public.booking_requests.requested_by_user_id IS
  'Account that initiated the booking request. Acceptance is decided by last_offer_by_user_id.';

CREATE OR REPLACE FUNCTION public.enforce_booking_request_recipient_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  artist_owner_id uuid;
  venue_owner_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.requested_by_user_id := auth.uid();
    END IF;

    IF NEW.requested_by_user_id IS NULL THEN
      RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_REQUIRED'
        USING ERRCODE = 'P0001';
    END IF;

    NEW.last_offer_by_user_id := NEW.requested_by_user_id;

    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.requested_by_user_id IS DISTINCT FROM OLD.requested_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    SELECT user_id INTO artist_owner_id
    FROM public.artists
    WHERE id = NEW.artist_id;

    SELECT user_id INTO venue_owner_id
    FROM public.venues
    WHERE id = NEW.venue_id;

    IF auth.uid() IS DISTINCT FROM artist_owner_id
      AND auth.uid() IS DISTINCT FROM venue_owner_id THEN
      RAISE EXCEPTION 'BOOKING_ONLY_RECIPIENT_CAN_ACCEPT'
        USING ERRCODE = 'P0001';
    END IF;

    IF auth.uid() = OLD.last_offer_by_user_id THEN
      RAISE EXCEPTION 'BOOKING_OFFERER_CANNOT_ACCEPT'
        USING ERRCODE = 'P0001';
    END IF;

    -- Accepting may copy the agreed amount; that is not a new offer.
    NEW.last_offer_by_user_id := OLD.last_offer_by_user_id;
    RETURN NEW;
  END IF;

  IF NEW.offer_amount IS DISTINCT FROM OLD.offer_amount
    OR NEW.counter_offer IS DISTINCT FROM OLD.counter_offer THEN
    NEW.last_offer_by_user_id := auth.uid();
  ELSIF NEW.last_offer_by_user_id IS DISTINCT FROM OLD.last_offer_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_LATEST_OFFER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;