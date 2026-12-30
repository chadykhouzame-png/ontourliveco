ALTER TABLE public.booking_requests
  ADD COLUMN requested_by_user_id uuid;

UPDATE public.booking_requests AS br
SET requested_by_user_id = CASE
  WHEN EXISTS (
    SELECT 1
    FROM public.booking_negotiations AS bn
    WHERE bn.booking_request_id = br.id
      AND bn.actor_type = 'artist'
      AND bn.action_type = 'initial_offer'
  ) THEN artist_owner.user_id
  ELSE venue_owner.user_id
END
FROM public.artists AS artist_owner, public.venues AS venue_owner
WHERE artist_owner.id = br.artist_id
  AND venue_owner.id = br.venue_id
  AND br.requested_by_user_id IS NULL;

ALTER TABLE public.booking_requests
  ALTER COLUMN requested_by_user_id SET DEFAULT auth.uid(),
  ALTER COLUMN requested_by_user_id SET NOT NULL;

COMMENT ON COLUMN public.booking_requests.requested_by_user_id IS
  'Account that initiated the booking request; only the other participating account may accept it.';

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

    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL
    AND NEW.requested_by_user_id IS DISTINCT FROM OLD.requested_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.status = 'accepted'
    AND OLD.status IS DISTINCT FROM 'accepted'
    AND auth.uid() IS NOT NULL THEN
    SELECT user_id INTO artist_owner_id
    FROM public.artists
    WHERE id = NEW.artist_id;

    SELECT user_id INTO venue_owner_id
    FROM public.venues
    WHERE id = NEW.venue_id;

    IF auth.uid() = NEW.requested_by_user_id THEN
      RAISE EXCEPTION 'BOOKING_REQUESTER_CANNOT_ACCEPT'
        USING ERRCODE = 'P0001';
    END IF;

    IF NOT (
      (NEW.requested_by_user_id = artist_owner_id AND auth.uid() = venue_owner_id)
      OR
      (NEW.requested_by_user_id = venue_owner_id AND auth.uid() = artist_owner_id)
    ) THEN
      RAISE EXCEPTION 'BOOKING_ONLY_RECIPIENT_CAN_ACCEPT'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_booking_request_recipient_acceptance
BEFORE INSERT OR UPDATE ON public.booking_requests
FOR EACH ROW
EXECUTE FUNCTION public.enforce_booking_request_recipient_acceptance();