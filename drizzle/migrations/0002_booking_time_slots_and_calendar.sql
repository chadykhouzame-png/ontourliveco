ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS end_time text;

CREATE OR REPLACE FUNCTION public.booking_slot_range(p_date date, p_start text, p_end text)
RETURNS tsrange
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_start timestamp;
  v_end timestamp;
BEGIN
  IF p_start IS NULL OR p_start !~ '^([01][0-9]|2[0-3]):[0-5][0-9]' THEN
    RETURN tsrange(p_date::timestamp, (p_date + 1)::timestamp, '[)');
  END IF;
  v_start := p_date::timestamp + substring(p_start from 1 for 5)::time;
  IF p_end IS NULL OR p_end !~ '^([01][0-9]|2[0-3]):[0-5][0-9]' THEN
    RETURN tsrange(v_start, (p_date + 1)::timestamp, '[)');
  END IF;
  v_end := p_date::timestamp + substring(p_end from 1 for 5)::time;
  IF v_end <= v_start THEN
    v_end := v_end + interval '1 day';
  END IF;
  RETURN tsrange(v_start, v_end, '[)');
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_artist_double_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'accepted' AND (
       TG_OP = 'INSERT'
       OR OLD.status IS DISTINCT FROM NEW.status
       OR OLD.requested_date IS DISTINCT FROM NEW.requested_date
       OR OLD.requested_time IS DISTINCT FROM NEW.requested_time
       OR OLD.end_time IS DISTINCT FROM NEW.end_time
     ) THEN
    IF EXISTS (
      SELECT 1 FROM public.booking_requests b
      WHERE b.artist_id = NEW.artist_id
        AND b.id <> NEW.id
        AND b.status = 'accepted'
        AND b.requested_date BETWEEN NEW.requested_date - 1 AND NEW.requested_date + 1
        AND public.booking_slot_range(b.requested_date, b.requested_time, b.end_time)
            && public.booking_slot_range(NEW.requested_date, NEW.requested_time, NEW.end_time)
    ) THEN
      RAISE EXCEPTION 'ARTIST_SLOT_TAKEN: the artist already has a confirmed booking that overlaps this time'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_artist_double_booking ON public.booking_requests;
CREATE TRIGGER prevent_artist_double_booking
BEFORE INSERT OR UPDATE ON public.booking_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_artist_double_booking();

CREATE OR REPLACE FUNCTION public.get_busy_slots(p_profile_type text, p_profile_id uuid, p_from date, p_to date)
RETURNS TABLE (busy_date date, start_time text, end_time text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.requested_date, b.requested_time, b.end_time
  FROM public.booking_requests b
  WHERE b.status = 'accepted'
    AND b.requested_date BETWEEN p_from AND p_to
    AND p_to - p_from <= 400
    AND (
      (p_profile_type = 'artist' AND b.artist_id = p_profile_id)
      OR (p_profile_type = 'venue' AND b.venue_id = p_profile_id)
    )
  ORDER BY b.requested_date, b.requested_time NULLS FIRST;
$$;

REVOKE EXECUTE ON FUNCTION public.get_busy_slots(text, uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_busy_slots(text, uuid, date, date) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.prevent_artist_double_booking() FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS booking_requests_artist_date_idx ON public.booking_requests (artist_id, requested_date);
CREATE INDEX IF NOT EXISTS booking_requests_venue_date_idx ON public.booking_requests (venue_id, requested_date);