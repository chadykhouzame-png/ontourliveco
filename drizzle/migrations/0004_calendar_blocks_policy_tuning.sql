DROP POLICY "Owners can view their unavailable times" ON public.calendar_blocks;
CREATE POLICY "Owners can view their unavailable times" ON public.calendar_blocks
  FOR SELECT TO authenticated
  USING (
    (artist_id IS NOT NULL AND public.user_owns_artist(artist_id))
    OR (venue_id IS NOT NULL AND public.user_owns_venue(venue_id))
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );