import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { escapeSearch } from '@/lib/venueDirectory';

export const GIG_PAGE_SIZE = 20;
export function usePublicGigs({ city = '', artist = '', date = '', artistId, page = 0 }: { city?: string; artist?: string; date?: string; artistId?: string; page?: number } = {}) {
  return useQuery({
    queryKey: ['public-gigs', city, artist, date, artistId, page],
    queryFn: async () => {
      let query = supabase.from('approved_upcoming_gigs').select('*', { count: 'exact' }).order('event_date').order('start_time').order('id');
      if (city.trim()) query = query.ilike('city', `%${escapeSearch(city)}%`);
      if (artist.trim()) query = query.ilike('artist_name', `%${escapeSearch(artist)}%`);
      if (date) query = query.eq('event_date', date);
      if (artistId) query = query.eq('artist_id', artistId);
      const { data, error, count } = await query.range(page * GIG_PAGE_SIZE, (page + 1) * GIG_PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data ?? [], count: count ?? 0 };
    },
  });
}
