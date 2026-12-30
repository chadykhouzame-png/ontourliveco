CREATE TABLE public.calendar_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid REFERENCES public.artists(id) ON DELETE CASCADE,
  venue_id uuid REFERENCES public.venues(id) ON DELETE CASCADE,
  block_date date NOT NULL,
  start_time text,
  end_time text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT calendar_blocks_one_owner CHECK ((artist_id IS NOT NULL) <> (venue_id IS NOT NULL)),
  CONSTRAINT calendar_blocks_start_format CHECK (start_time IS NULL OR start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT calendar_blocks_end_format CHECK (end_time IS NULL OR end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT calendar_blocks_times_together CHECK ((start_time IS NULL) = (end_time IS NULL)),
  CONSTRAINT calendar_blocks_note_length CHECK (note IS NULL OR char_length(note) <= 200)
);

CREATE INDEX calendar_blocks_artist_date_idx ON public.calendar_blocks (artist_id, block_date);
CREATE INDEX calendar_blocks_venue_date_idx ON public.calendar_blocks (venue_id, block_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_blocks TO authenticated;
GRANT ALL ON public.calendar_blocks TO service_role;

ALTER TABLE public.calendar_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their unavailable times" ON public.calendar_blocks
  FOR SELECT TO authenticated
  USING (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "Owners can add unavailable times" ON public.calendar_blocks
  FOR INSERT TO authenticated
  WITH CHECK (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
  );

CREATE POLICY "Owners can change unavailable times" ON public.calendar_blocks
  FOR UPDATE TO authenticated
  USING (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
  )
  WITH CHECK (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
  );

CREATE POLICY "Owners can remove unavailable times" ON public.calendar_blocks
  FOR DELETE TO authenticated
  USING (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
  );

-- Dates and times only: never the note or who set it.
CREATE OR REPLACE FUNCTION public.get_unavailable_times(p_profile_type text, p_profile_id uuid, p_from date, p_to date)
RETURNS TABLE(busy_date date, start_time text, end_time text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.block_date, c.start_time, c.end_time
  FROM public.calendar_blocks c
  WHERE c.block_date BETWEEN p_from AND p_to
    AND p_to - p_from <= 400
    AND (
      (p_profile_type = 'artist' AND c.artist_id = p_profile_id)
      OR (p_profile_type = 'venue' AND c.venue_id = p_profile_id)
    )
  ORDER BY c.block_date, c.start_time NULLS FIRST;
$$;

REVOKE ALL ON FUNCTION public.get_unavailable_times(text, uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_unavailable_times(text, uuid, date, date) TO authenticated, service_role;