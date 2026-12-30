import { useQuery } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { BusySlot } from '@/lib/bookingSlots';

/**
 * Times an artist or venue is already booked (confirmed bookings only).
 * Returns dates and times only — never who the booking is with.
 */
export function useBusySlots(profileType: 'artist' | 'venue', profileId?: string | null) {
  return useQuery({
    queryKey: ['busy-slots', profileType, profileId],
    enabled: !!profileId,
    staleTime: 30_000,
    queryFn: async (): Promise<BusySlot[]> => {
      const today = new Date();
      const { data, error } = await supabase.rpc('get_busy_slots', {
        p_profile_type: profileType,
        p_profile_id: profileId as string,
        p_from: format(addDays(today, -1), 'yyyy-MM-dd'),
        p_to: format(addDays(today, 365), 'yyyy-MM-dd'),
      });
      if (error) throw error;
      return (data ?? []) as BusySlot[];
    },
  });
}
