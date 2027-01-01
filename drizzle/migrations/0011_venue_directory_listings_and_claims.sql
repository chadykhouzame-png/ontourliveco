CREATE TABLE public.venue_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  address text NOT NULL CHECK (char_length(btrim(address)) BETWEEN 1 AND 200),
  area text NOT NULL DEFAULT 'Sydney CBD' CHECK (char_length(area) <= 80),
  city text NOT NULL DEFAULT 'Sydney' CHECK (char_length(city) <= 80),
  venue_type public.venue_type NOT NULL DEFAULT 'other',
  website_url text CHECK (website_url IS NULL OR (char_length(website_url) <= 300 AND website_url ~* '^https?://')),
  source_note text CHECK (source_note IS NULL OR char_length(source_note) <= 300),
  is_published boolean NOT NULL DEFAULT true,
  claim_status text NOT NULL DEFAULT 'unclaimed' CHECK (claim_status IN ('unclaimed', 'claimed')),
  claimed_venue_id uuid REFERENCES public.venues(id) ON DELETE SET NULL,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX venue_listings_name_address_key ON public.venue_listings (lower(btrim(name)), lower(btrim(address)));
CREATE INDEX venue_listings_claimed_venue_id_idx ON public.venue_listings (claimed_venue_id);
CREATE INDEX venue_listings_area_name_idx ON public.venue_listings (area, name, id);

GRANT SELECT ON public.venue_listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venue_listings TO authenticated;
GRANT ALL ON public.venue_listings TO service_role;
ALTER TABLE public.venue_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors view published listings" ON public.venue_listings
  FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "Members view published listings, admins all" ON public.venue_listings
  FOR SELECT TO authenticated
  USING (is_published = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add listings" ON public.venue_listings
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit listings" ON public.venue_listings
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins remove listings" ON public.venue_listings
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TRIGGER update_venue_listings_updated_at BEFORE UPDATE ON public.venue_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.venue_listing_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.venue_listings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 1 AND 100),
  role_at_venue text NOT NULL CHECK (char_length(btrim(role_at_venue)) BETWEEN 1 AND 100),
  work_email text NOT NULL CHECK (char_length(work_email) BETWEEN 3 AND 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 30),
  evidence text NOT NULL CHECK (char_length(btrim(evidence)) BETWEEN 10 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note text CHECK (admin_note IS NULL OR char_length(admin_note) <= 500),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX venue_listing_claims_listing_id_idx ON public.venue_listing_claims (listing_id);
CREATE INDEX venue_listing_claims_user_id_idx ON public.venue_listing_claims (user_id, created_at DESC);
CREATE INDEX venue_listing_claims_status_idx ON public.venue_listing_claims (status, created_at DESC);
CREATE UNIQUE INDEX venue_listing_claims_one_pending_key ON public.venue_listing_claims (listing_id, user_id) WHERE status = 'pending';

GRANT SELECT, INSERT ON public.venue_listing_claims TO authenticated;
GRANT ALL ON public.venue_listing_claims TO service_role;
ALTER TABLE public.venue_listing_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Claimants view own requests, admins all" ON public.venue_listing_claims
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Members submit their own pending request" ON public.venue_listing_claims
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND status = 'pending'
    AND admin_note IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL
  );

CREATE FUNCTION public.prevent_claim_on_claimed_listing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.venue_listings
    WHERE id = NEW.listing_id AND claim_status = 'unclaimed' AND is_published = true
  ) THEN
    RAISE EXCEPTION 'LISTING_NOT_CLAIMABLE';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.prevent_claim_on_claimed_listing() FROM public, anon, authenticated;
CREATE TRIGGER venue_listing_claims_claimable BEFORE INSERT ON public.venue_listing_claims
  FOR EACH ROW EXECUTE FUNCTION public.prevent_claim_on_claimed_listing();

CREATE FUNCTION public.review_venue_listing_claim(p_claim_id uuid, p_approve boolean, p_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_claim public.venue_listing_claims%ROWTYPE;
  v_listing public.venue_listings%ROWTYPE;
  v_note text := NULLIF(left(btrim(coalesce(p_note, '')), 500), '');
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'ADMIN_ONLY';
  END IF;
  SELECT * INTO v_claim FROM public.venue_listing_claims WHERE id = p_claim_id FOR UPDATE;
  IF NOT FOUND OR v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'CLAIM_NOT_PENDING';
  END IF;
  IF p_approve THEN
    SELECT * INTO v_listing FROM public.venue_listings WHERE id = v_claim.listing_id FOR UPDATE;
    IF v_listing.claim_status <> 'unclaimed' THEN
      RAISE EXCEPTION 'LISTING_ALREADY_CLAIMED';
    END IF;
    UPDATE public.venue_listings
      SET claim_status = 'claimed', claimed_at = now(),
          claimed_venue_id = (SELECT id FROM public.venues WHERE user_id = v_claim.user_id ORDER BY created_at LIMIT 1)
      WHERE id = v_claim.listing_id;
    UPDATE public.venue_listing_claims
      SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(),
          admin_note = 'Another request for this venue was approved.'
      WHERE listing_id = v_claim.listing_id AND status = 'pending' AND id <> p_claim_id;
  END IF;
  UPDATE public.venue_listing_claims
    SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
        reviewed_by = auth.uid(), reviewed_at = now(), admin_note = v_note
    WHERE id = p_claim_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.review_venue_listing_claim(uuid, boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_venue_listing_claim(uuid, boolean, text) TO authenticated, service_role;

CREATE FUNCTION public.link_claimed_listings_to_new_venue()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.venue_listings l
    SET claimed_venue_id = NEW.id
    WHERE l.claim_status = 'claimed' AND l.claimed_venue_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.venue_listing_claims c
        WHERE c.listing_id = l.id AND c.user_id = NEW.user_id AND c.status = 'approved'
      );
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.link_claimed_listings_to_new_venue() FROM public, anon, authenticated;
CREATE TRIGGER venues_link_claimed_listings AFTER INSERT ON public.venues
  FOR EACH ROW EXECUTE FUNCTION public.link_claimed_listings_to_new_venue();