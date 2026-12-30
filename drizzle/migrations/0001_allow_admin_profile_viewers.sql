ALTER TABLE public.profile_views
DROP CONSTRAINT profile_views_viewer_type_check;

ALTER TABLE public.profile_views
ADD CONSTRAINT profile_views_viewer_type_check
CHECK (viewer_type IN ('artist', 'venue', 'admin', 'anonymous'));