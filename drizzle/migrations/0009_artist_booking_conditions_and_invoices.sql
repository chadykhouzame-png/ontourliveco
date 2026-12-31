-- 1. Booking conditions on the artist profile
ALTER TABLE public.artists
  ADD COLUMN cancellation_notice_days integer,
  ADD COLUMN deposit_percent integer NOT NULL DEFAULT 0,
  ADD COLUMN deposit_refundable boolean NOT NULL DEFAULT false,
  ADD COLUMN booking_terms_note text;

ALTER TABLE public.artists
  ADD CONSTRAINT artists_cancellation_notice_days_check CHECK (cancellation_notice_days IS NULL OR cancellation_notice_days BETWEEN 0 AND 365),
  ADD CONSTRAINT artists_deposit_percent_check CHECK (deposit_percent BETWEEN 0 AND 100),
  ADD CONSTRAINT artists_booking_terms_note_check CHECK (booking_terms_note IS NULL OR char_length(booking_terms_note) <= 500);

GRANT SELECT (cancellation_notice_days, deposit_percent, deposit_refundable, booking_terms_note)
  ON public.artists TO authenticated;

-- 2. Private business details used on invoices
CREATE TABLE public.artist_business_details (
  artist_id uuid PRIMARY KEY REFERENCES public.artists(id) ON DELETE CASCADE,
  legal_name text NOT NULL CHECK (char_length(legal_name) BETWEEN 1 AND 200),
  abn text NOT NULL CHECK (abn ~ '^[0-9]{11}$'),
  gst_registered boolean NOT NULL DEFAULT false,
  business_address text CHECK (business_address IS NULL OR char_length(business_address) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.artist_business_details TO authenticated;
GRANT ALL ON public.artist_business_details TO service_role;
ALTER TABLE public.artist_business_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners and admins can view business details"
  ON public.artist_business_details FOR SELECT TO authenticated
  USING (public.user_owns_artist(artist_id) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Owners can add business details"
  ON public.artist_business_details FOR INSERT TO authenticated
  WITH CHECK (public.user_owns_artist(artist_id));
CREATE POLICY "Owners can change business details"
  ON public.artist_business_details FOR UPDATE TO authenticated
  USING (public.user_owns_artist(artist_id))
  WITH CHECK (public.user_owns_artist(artist_id));

CREATE TRIGGER update_artist_business_details_updated_at
  BEFORE UPDATE ON public.artist_business_details
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Each booking request keeps its own copy of the conditions
ALTER TABLE public.booking_requests
  ADD COLUMN terms_cancellation_days integer,
  ADD COLUMN terms_deposit_percent integer NOT NULL DEFAULT 0,
  ADD COLUMN terms_deposit_refundable boolean NOT NULL DEFAULT false,
  ADD COLUMN terms_note text;

ALTER TABLE public.booking_requests
  ADD CONSTRAINT booking_requests_terms_cancellation_days_check CHECK (terms_cancellation_days IS NULL OR terms_cancellation_days BETWEEN 0 AND 365),
  ADD CONSTRAINT booking_requests_terms_deposit_percent_check CHECK (terms_deposit_percent BETWEEN 0 AND 100),
  ADD CONSTRAINT booking_requests_terms_note_check CHECK (terms_note IS NULL OR char_length(terms_note) <= 500);

CREATE OR REPLACE FUNCTION public.enforce_booking_request_recipient_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  artist_owner_id uuid;
  venue_owner_id uuid;
  terms_changed boolean;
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

    -- The request starts with the artist's current booking conditions.
    SELECT a.cancellation_notice_days, a.deposit_percent, a.deposit_refundable, a.booking_terms_note
      INTO NEW.terms_cancellation_days, NEW.terms_deposit_percent, NEW.terms_deposit_refundable, NEW.terms_note
    FROM public.artists a
    WHERE a.id = NEW.artist_id;

    NEW.terms_deposit_percent := COALESCE(NEW.terms_deposit_percent, 0);
    NEW.terms_deposit_refundable := COALESCE(NEW.terms_deposit_refundable, false);

    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.requested_by_user_id IS DISTINCT FROM OLD.requested_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  terms_changed :=
    NEW.terms_cancellation_days IS DISTINCT FROM OLD.terms_cancellation_days
    OR NEW.terms_deposit_percent IS DISTINCT FROM OLD.terms_deposit_percent
    OR NEW.terms_deposit_refundable IS DISTINCT FROM OLD.terms_deposit_refundable
    OR NEW.terms_note IS DISTINCT FROM OLD.terms_note;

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

    -- Conditions cannot change in the same step as accepting them.
    IF terms_changed THEN
      RAISE EXCEPTION 'BOOKING_TERMS_LOCKED'
        USING ERRCODE = 'P0001';
    END IF;

    -- Accepting may copy the agreed amount; that is not a new offer.
    NEW.last_offer_by_user_id := OLD.last_offer_by_user_id;
    RETURN NEW;
  END IF;

  IF terms_changed THEN
    SELECT user_id INTO artist_owner_id
    FROM public.artists
    WHERE id = NEW.artist_id;

    -- Only the artist may change the conditions, and only while the request is waiting.
    IF OLD.status IS DISTINCT FROM 'pending'
      OR NEW.status IS DISTINCT FROM 'pending'
      OR auth.uid() IS DISTINCT FROM artist_owner_id THEN
      RAISE EXCEPTION 'BOOKING_TERMS_LOCKED'
        USING ERRCODE = 'P0001';
    END IF;

    -- New conditions are a new offer: the venue has to accept them.
    NEW.last_offer_by_user_id := auth.uid();
  ELSIF NEW.offer_amount IS DISTINCT FROM OLD.offer_amount
    OR NEW.counter_offer IS DISTINCT FROM OLD.counter_offer THEN
    NEW.last_offer_by_user_id := auth.uid();
  ELSIF NEW.last_offer_by_user_id IS DISTINCT FROM OLD.last_offer_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_LATEST_OFFER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Invoices created automatically on acceptance
CREATE SEQUENCE public.booking_invoice_number_seq;

CREATE TABLE public.booking_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_request_id uuid NOT NULL UNIQUE REFERENCES public.booking_requests(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  invoice_number text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  supplier_name text NOT NULL,
  supplier_abn text,
  supplier_gst_registered boolean NOT NULL DEFAULT false,
  supplier_address text,
  artist_name text NOT NULL,
  recipient_name text NOT NULL,
  recipient_city text,
  service_date date NOT NULL,
  start_time text,
  end_time text,
  amount integer NOT NULL,
  gst_amount numeric(12,2) NOT NULL DEFAULT 0,
  total_amount numeric(12,2) NOT NULL,
  deposit_percent integer NOT NULL DEFAULT 0,
  deposit_amount numeric(12,2) NOT NULL DEFAULT 0,
  deposit_refundable boolean NOT NULL DEFAULT false,
  cancellation_days integer,
  terms_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX booking_invoices_artist_id_idx ON public.booking_invoices (artist_id);
CREATE INDEX booking_invoices_venue_id_idx ON public.booking_invoices (venue_id);

GRANT SELECT ON public.booking_invoices TO authenticated;
GRANT ALL ON public.booking_invoices TO service_role;
ALTER TABLE public.booking_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Booking participants and admins can view invoices"
  ON public.booking_invoices FOR SELECT TO authenticated
  USING (
    public.user_owns_artist(artist_id)
    OR public.user_owns_venue(venue_id)
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

CREATE OR REPLACE FUNCTION public.create_booking_invoice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_amount integer;
  v_artist record;
  v_venue record;
  v_biz record;
  v_gst numeric(12,2);
  v_total numeric(12,2);
  v_registered boolean;
BEGIN
  v_amount := COALESCE(NEW.counter_offer, NEW.offer_amount);
  IF v_amount IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT artist_name, first_name, last_name INTO v_artist FROM public.artists WHERE id = NEW.artist_id;
  SELECT venue_name, city INTO v_venue FROM public.venues WHERE id = NEW.venue_id;
  SELECT legal_name, abn, gst_registered, business_address INTO v_biz
    FROM public.artist_business_details WHERE artist_id = NEW.artist_id;

  v_registered := COALESCE(v_biz.gst_registered, false);
  v_gst := CASE WHEN v_registered THEN round(v_amount * 0.10, 2) ELSE 0 END;
  v_total := v_amount + v_gst;

  INSERT INTO public.booking_invoices (
    booking_request_id, artist_id, venue_id, invoice_number,
    supplier_name, supplier_abn, supplier_gst_registered, supplier_address,
    artist_name, recipient_name, recipient_city,
    service_date, start_time, end_time,
    amount, gst_amount, total_amount,
    deposit_percent, deposit_amount, deposit_refundable, cancellation_days, terms_note
  ) VALUES (
    NEW.id, NEW.artist_id, NEW.venue_id,
    'OTL-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.booking_invoice_number_seq')::text, 5, '0'),
    COALESCE(v_biz.legal_name, NULLIF(trim(concat_ws(' ', v_artist.first_name, v_artist.last_name)), ''), v_artist.artist_name),
    v_biz.abn, v_registered, v_biz.business_address,
    v_artist.artist_name, v_venue.venue_name, v_venue.city,
    NEW.requested_date, NEW.requested_time, NEW.end_time,
    v_amount, v_gst, v_total,
    NEW.terms_deposit_percent, round(v_total * NEW.terms_deposit_percent / 100.0, 2),
    NEW.terms_deposit_refundable, NEW.terms_cancellation_days, NEW.terms_note
  )
  ON CONFLICT (booking_request_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_booking_invoice() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER create_booking_invoice_on_acceptance
  AFTER UPDATE OF status ON public.booking_requests
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted')
  EXECUTE FUNCTION public.create_booking_invoice();

-- 5. Business details added later fill in invoices that are not paid yet
CREATE OR REPLACE FUNCTION public.sync_unpaid_invoices_with_business_details()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.booking_invoices i
  SET supplier_name = NEW.legal_name,
      supplier_abn = NEW.abn,
      supplier_gst_registered = NEW.gst_registered,
      supplier_address = NEW.business_address,
      gst_amount = CASE WHEN NEW.gst_registered THEN round(i.amount * 0.10, 2) ELSE 0 END,
      total_amount = i.amount + CASE WHEN NEW.gst_registered THEN round(i.amount * 0.10, 2) ELSE 0 END,
      deposit_amount = round((i.amount + CASE WHEN NEW.gst_registered THEN round(i.amount * 0.10, 2) ELSE 0 END) * i.deposit_percent / 100.0, 2)
  FROM public.booking_requests b
  WHERE i.artist_id = NEW.artist_id
    AND b.id = i.booking_request_id
    AND b.status = 'accepted'
    AND b.payment_status IS DISTINCT FROM 'paid';
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_unpaid_invoices_with_business_details() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sync_unpaid_invoices_with_business_details
  AFTER INSERT OR UPDATE ON public.artist_business_details
  FOR EACH ROW EXECUTE FUNCTION public.sync_unpaid_invoices_with_business_details();