ALTER TABLE public.booking_requests ADD COLUMN artist_gig_approved boolean NOT NULL DEFAULT false, ADD COLUMN venue_gig_approved boolean NOT NULL DEFAULT false;

CREATE FUNCTION public.guard_booking_gig_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.artist_gig_approved := false; NEW.venue_gig_approved := false; RETURN NEW;
 END IF;
 IF NEW.requested_date IS DISTINCT FROM OLD.requested_date OR NEW.requested_time IS DISTINCT FROM OLD.requested_time OR NEW.end_time IS DISTINCT FROM OLD.end_time OR NEW.artist_id IS DISTINCT FROM OLD.artist_id OR NEW.venue_id IS DISTINCT FROM OLD.venue_id OR NEW.status IS DISTINCT FROM OLD.status THEN
  NEW.artist_gig_approved := false; NEW.venue_gig_approved := false; RETURN NEW;
 END IF;
 IF NEW.artist_gig_approved IS DISTINCT FROM OLD.artist_gig_approved AND NOT EXISTS (SELECT 1 FROM public.artists WHERE id = OLD.artist_id AND user_id = auth.uid()) THEN RAISE EXCEPTION 'ARTIST_APPROVAL_ONLY'; END IF;
 IF NEW.venue_gig_approved IS DISTINCT FROM OLD.venue_gig_approved AND NOT EXISTS (SELECT 1 FROM public.venues WHERE id = OLD.venue_id AND user_id = auth.uid()) THEN RAISE EXCEPTION 'VENUE_APPROVAL_ONLY'; END IF;
 IF (NEW.artist_gig_approved OR NEW.venue_gig_approved) AND NEW.status <> 'accepted' THEN RAISE EXCEPTION 'CONFIRMED_BOOKING_REQUIRED'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_booking_gig_approval BEFORE INSERT OR UPDATE ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.guard_booking_gig_approval();

CREATE FUNCTION public.set_booking_gig_approval(p_booking_id uuid, p_role text, p_approved boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.booking_requests;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
 SELECT * INTO b FROM public.booking_requests WHERE id = p_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'BOOKING_NOT_AVAILABLE'; END IF;
 IF p_approved IS NULL THEN RAISE EXCEPTION 'APPROVAL_REQUIRED'; END IF;
 IF p_role = 'artist' AND EXISTS (SELECT 1 FROM public.artists WHERE id = b.artist_id AND user_id = auth.uid()) THEN
  IF p_approved AND (b.status <> 'accepted' OR b.requested_date < CURRENT_DATE) THEN RAISE EXCEPTION 'UPCOMING_CONFIRMED_BOOKING_REQUIRED'; END IF;
  UPDATE public.booking_requests SET artist_gig_approved = p_approved WHERE id = b.id;
 ELSIF p_role = 'venue' AND EXISTS (SELECT 1 FROM public.venues WHERE id = b.venue_id AND user_id = auth.uid()) THEN
  IF p_approved AND (b.status <> 'accepted' OR b.requested_date < CURRENT_DATE) THEN RAISE EXCEPTION 'UPCOMING_CONFIRMED_BOOKING_REQUIRED'; END IF;
  UPDATE public.booking_requests SET venue_gig_approved = p_approved WHERE id = b.id;
 ELSE RAISE EXCEPTION 'PARTICIPANT_ONLY'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_booking_gig_approval(uuid,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_booking_gig_approval(uuid,text,boolean) TO authenticated;

CREATE TABLE public.artist_added_gigs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 event_date date NOT NULL, start_time text NOT NULL, end_time text,
 ticket_url text CHECK (ticket_url IS NULL OR (length(ticket_url) <= 500 AND ticket_url ~ '^https://[^[:space:]]+$')),
 artist_approved boolean NOT NULL DEFAULT true, venue_approved boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 CHECK (end_time IS NULL OR end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);
GRANT SELECT ON public.artist_added_gigs TO authenticated;
GRANT ALL ON public.artist_added_gigs TO service_role;
ALTER TABLE public.artist_added_gigs ENABLE ROW LEVEL SECURITY;
CREATE INDEX artist_added_gigs_artist_idx ON public.artist_added_gigs(artist_id,event_date,id);
CREATE INDEX artist_added_gigs_venue_idx ON public.artist_added_gigs(venue_id,event_date,id);
CREATE POLICY "Participants read added shows" ON public.artist_added_gigs FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.artists a WHERE a.id = artist_id AND a.user_id = (SELECT auth.uid())) OR
 EXISTS (SELECT 1 FROM public.venues v WHERE v.id = venue_id AND v.user_id = (SELECT auth.uid()))
);

CREATE FUNCTION public.submit_artist_gig(p_artist_id uuid,p_venue_id uuid,p_date date,p_start text,p_end text DEFAULT NULL,p_ticket_url text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE gid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.artists WHERE id = p_artist_id AND user_id = auth.uid()) THEN RAISE EXCEPTION 'ARTIST_ONLY'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.venues WHERE id = p_venue_id AND is_profile_complete = true) THEN RAISE EXCEPTION 'REGISTERED_VENUE_REQUIRED'; END IF;
 IF p_date IS NULL OR p_date < CURRENT_DATE THEN RAISE EXCEPTION 'UPCOMING_DATE_REQUIRED'; END IF;
 IF EXISTS (SELECT 1 FROM public.booking_requests WHERE artist_id = p_artist_id AND venue_id = p_venue_id AND requested_date = p_date AND status = 'accepted') THEN RAISE EXCEPTION 'USE_BOOKING_SHARING'; END IF;
 IF EXISTS (SELECT 1 FROM public.artist_added_gigs WHERE artist_id = p_artist_id AND venue_id = p_venue_id AND event_date = p_date AND start_time = p_start AND artist_approved) THEN RAISE EXCEPTION 'SHOW_ALREADY_ADDED'; END IF;
 INSERT INTO public.artist_added_gigs(artist_id,venue_id,event_date,start_time,end_time,ticket_url) VALUES(p_artist_id,p_venue_id,p_date,p_start,NULLIF(p_end,''),NULLIF(p_ticket_url,'')) RETURNING id INTO gid;
 RETURN gid;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_artist_gig(uuid,uuid,date,text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_artist_gig(uuid,uuid,date,text,text,text) TO authenticated;

CREATE FUNCTION public.set_added_gig_approval(p_gig_id uuid,p_role text,p_approved boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.artist_added_gigs;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
 SELECT * INTO g FROM public.artist_added_gigs WHERE id = p_gig_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'SHOW_NOT_AVAILABLE'; END IF;
 IF p_approved IS NULL THEN RAISE EXCEPTION 'APPROVAL_REQUIRED'; END IF;
 IF p_approved AND g.event_date < CURRENT_DATE THEN RAISE EXCEPTION 'UPCOMING_DATE_REQUIRED'; END IF;
 IF p_role = 'artist' AND EXISTS (SELECT 1 FROM public.artists WHERE id = g.artist_id AND user_id = auth.uid()) THEN
  UPDATE public.artist_added_gigs SET artist_approved = p_approved WHERE id = g.id;
 ELSIF p_role = 'venue' AND EXISTS (SELECT 1 FROM public.venues WHERE id = g.venue_id AND user_id = auth.uid()) THEN
  UPDATE public.artist_added_gigs SET venue_approved = p_approved WHERE id = g.id;
 ELSE RAISE EXCEPTION 'PARTICIPANT_ONLY'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_added_gig_approval(uuid,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_added_gig_approval(uuid,text,boolean) TO authenticated;

CREATE VIEW public.approved_upcoming_gigs WITH (security_barrier = true) AS
 SELECT b.id, b.artist_id, b.venue_id, a.artist_name, v.venue_name, v.city, b.requested_date AS event_date, b.requested_time AS start_time, b.end_time, NULL::text AS ticket_url, 'booking'::text AS source
 FROM public.booking_requests b JOIN public.artists a ON a.id = b.artist_id JOIN public.venues v ON v.id = b.venue_id
 WHERE b.artist_gig_approved AND b.venue_gig_approved AND b.status = 'accepted' AND b.requested_date >= CURRENT_DATE
 UNION ALL
 SELECT g.id, g.artist_id, g.venue_id, a.artist_name, v.venue_name, v.city, g.event_date, g.start_time, g.end_time, g.ticket_url, 'artist_added'::text AS source
 FROM public.artist_added_gigs g JOIN public.artists a ON a.id = g.artist_id JOIN public.venues v ON v.id = g.venue_id
 WHERE g.artist_approved AND g.venue_approved AND g.event_date >= CURRENT_DATE;
COMMENT ON VIEW public.approved_upcoming_gigs IS 'Intentional owner-executed public projection: only dual-approved upcoming show details. Never add private booking fields.';
GRANT SELECT ON public.approved_upcoming_gigs TO anon,authenticated,service_role;
CREATE INDEX booking_public_gigs_idx ON public.booking_requests(requested_date,id) WHERE artist_gig_approved AND venue_gig_approved AND status = 'accepted';