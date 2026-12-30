ALTER TABLE public.booking_requests
  ALTER COLUMN last_offer_by_user_id SET DEFAULT auth.uid();