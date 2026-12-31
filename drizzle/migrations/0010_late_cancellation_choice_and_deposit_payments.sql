ALTER TABLE public.artists
  ADD COLUMN late_cancellation_policy text NOT NULL DEFAULT 'full_fee'
    CONSTRAINT artists_late_cancellation_policy_check CHECK (late_cancellation_policy IN ('full_fee', 'deposit_only'));
GRANT SELECT (late_cancellation_policy) ON public.artists TO authenticated;

ALTER TABLE public.booking_requests
  ADD COLUMN terms_late_cancellation text NOT NULL DEFAULT 'full_fee'
    CONSTRAINT booking_requests_terms_late_cancellation_check CHECK (terms_late_cancellation IN ('full_fee', 'deposit_only')),
  ADD COLUMN deposit_paid_cents integer,
  ADD COLUMN deposit_checkout_session_id text;

ALTER TABLE public.booking_invoices
  ADD COLUMN late_cancellation text NOT NULL DEFAULT 'full_fee'
    CONSTRAINT booking_invoices_late_cancellation_check CHECK (late_cancellation IN ('full_fee', 'deposit_only'));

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
      -- Payment details are only ever written by the payment system.
      NEW.payment_status := 'unpaid';
      NEW.payment_amount := NULL;
      NEW.payment_intent_id := NULL;
      NEW.platform_fee := NULL;
      NEW.stripe_checkout_session_id := NULL;
      NEW.deposit_paid_cents := NULL;
      NEW.deposit_checkout_session_id := NULL;
    END IF;

    IF NEW.requested_by_user_id IS NULL THEN
      RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_REQUIRED'
        USING ERRCODE = 'P0001';
    END IF;

    NEW.last_offer_by_user_id := NEW.requested_by_user_id;

    -- The request starts with the artist's current booking conditions.
    SELECT a.cancellation_notice_days, a.deposit_percent, a.deposit_refundable, a.booking_terms_note, a.late_cancellation_policy
      INTO NEW.terms_cancellation_days, NEW.terms_deposit_percent, NEW.terms_deposit_refundable, NEW.terms_note, NEW.terms_late_cancellation
    FROM public.artists a
    WHERE a.id = NEW.artist_id;

    NEW.terms_deposit_percent := COALESCE(NEW.terms_deposit_percent, 0);
    NEW.terms_deposit_refundable := COALESCE(NEW.terms_deposit_refundable, false);
    NEW.terms_late_cancellation := COALESCE(NEW.terms_late_cancellation, 'full_fee');

    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.requested_by_user_id IS DISTINCT FROM OLD.requested_by_user_id THEN
    RAISE EXCEPTION 'BOOKING_REQUEST_SENDER_IMMUTABLE'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.payment_amount IS DISTINCT FROM OLD.payment_amount
    OR NEW.payment_intent_id IS DISTINCT FROM OLD.payment_intent_id
    OR NEW.platform_fee IS DISTINCT FROM OLD.platform_fee
    OR NEW.stripe_checkout_session_id IS DISTINCT FROM OLD.stripe_checkout_session_id
    OR NEW.deposit_paid_cents IS DISTINCT FROM OLD.deposit_paid_cents
    OR NEW.deposit_checkout_session_id IS DISTINCT FROM OLD.deposit_checkout_session_id THEN
    RAISE EXCEPTION 'BOOKING_PAYMENT_FIELDS_LOCKED'
      USING ERRCODE = 'P0001';
  END IF;

  terms_changed :=
    NEW.terms_cancellation_days IS DISTINCT FROM OLD.terms_cancellation_days
    OR NEW.terms_deposit_percent IS DISTINCT FROM OLD.terms_deposit_percent
    OR NEW.terms_deposit_refundable IS DISTINCT FROM OLD.terms_deposit_refundable
    OR NEW.terms_late_cancellation IS DISTINCT FROM OLD.terms_late_cancellation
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
    deposit_percent, deposit_amount, deposit_refundable, cancellation_days, terms_note, late_cancellation
  ) VALUES (
    NEW.id, NEW.artist_id, NEW.venue_id,
    'OTL-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.booking_invoice_number_seq')::text, 5, '0'),
    COALESCE(v_biz.legal_name, NULLIF(trim(concat_ws(' ', v_artist.first_name, v_artist.last_name)), ''), v_artist.artist_name),
    v_biz.abn, v_registered, v_biz.business_address,
    v_artist.artist_name, v_venue.venue_name, v_venue.city,
    NEW.requested_date, NEW.requested_time, NEW.end_time,
    v_amount, v_gst, v_total,
    NEW.terms_deposit_percent, round(v_total * NEW.terms_deposit_percent / 100.0, 2),
    NEW.terms_deposit_refundable, NEW.terms_cancellation_days, NEW.terms_note, NEW.terms_late_cancellation
  )
  ON CONFLICT (booking_request_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_booking_invoice() FROM PUBLIC, anon, authenticated;