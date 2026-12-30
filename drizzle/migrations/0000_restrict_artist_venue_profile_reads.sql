DROP POLICY IF EXISTS "Anyone can view artist profiles" ON public.artists;
DROP POLICY IF EXISTS "Admins can view all artists" ON public.artists;
CREATE POLICY "Members view complete artist profiles, owners and admins all"
  ON public.artists FOR SELECT TO authenticated
  USING (
    is_profile_complete = true
    OR user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Anyone can view venue profiles" ON public.venues;
DROP POLICY IF EXISTS "Admins can view all venues" ON public.venues;
CREATE POLICY "Members view complete venue profiles, owners and admins all"
  ON public.venues FOR SELECT TO authenticated
  USING (
    is_profile_complete = true
    OR user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

-- Signed-out visitors have no read rule any more, so remove their read privileges too.
REVOKE SELECT ON public.artists FROM anon;
REVOKE SELECT (id, user_id, artist_name, primary_city, bio, genres, profile_image_url, instagram_url, soundcloud_url, spotify_url, fee_range_min, fee_range_max, show_fee_range, is_profile_complete, created_at, updated_at, first_name, last_name, review_status, tiktok_url, average_rating, total_reviews, stripe_onboarding_complete, age) ON public.artists FROM anon;
REVOKE SELECT ON public.venues FROM anon;