/**
 * Artist details that signed-in members are allowed to read.
 *
 * `mobile` and `stripe_account_id` are deliberately hidden in the database, so
 * asking for every column (`*`) from `artists` is refused outright. Always
 * read artists through these lists. The owner's own mobile number comes from
 * the `get_my_artist_mobile` database function instead.
 */
export const ARTIST_READABLE_COLUMNS =
  'id, user_id, artist_name, primary_city, bio, genres, profile_image_url, instagram_url, soundcloud_url, spotify_url, tiktok_url, fee_range_min, fee_range_max, show_fee_range, is_profile_complete, created_at, updated_at, first_name, last_name, review_status, average_rating, total_reviews, stripe_onboarding_complete, age, cancellation_notice_days, deposit_percent, deposit_refundable, late_cancellation_policy, booking_terms_note' as const;

/** Artists together with their travel dates (search). */
export const ARTIST_WITH_TRAVEL_SELECT = `${ARTIST_READABLE_COLUMNS}, travel_dates(*)` as const;

/** Booking requests together with the artist they are for (venue dashboard). */
export const BOOKING_WITH_ARTIST_SELECT = `*, artist:artists(${ARTIST_READABLE_COLUMNS})` as const;
