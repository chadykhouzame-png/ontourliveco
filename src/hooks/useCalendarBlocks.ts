import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { BusySlot } from '@/lib/bookingSlots';
import { CalendarBlock } from '@/types/database';

type Role = 'artist' | 'venue';

export interface NewCalendarBlock {
  block_date: string;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
}

/** The signed-in artist's or venue's own unavailable times, with add and remove. */
export function useCalendarBlocks(role: Role, ownerId?: string | null) {
  const queryClient = useQueryClient();
  const key = ['calendar-blocks', role, ownerId];
  const ownerColumn = role === 'artist' ? 'artist_id' : 'venue_id';

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ['unavailable-times', role, ownerId] });
  };

  const query = useQuery({
    queryKey: key,
    enabled: !!ownerId,
    queryFn: async (): Promise<CalendarBlock[]> => {
      const { data, error } = await supabase
        .from('calendar_blocks')
        .select('id, artist_id, venue_id, block_date, start_time, end_time, note, created_at')
        .eq(ownerColumn, ownerId as string)
        .gte('block_date', format(addDays(new Date(), -62), 'yyyy-MM-dd'))
        .order('block_date', { ascending: true })
        .order('id', { ascending: true });
      if (error) throw error;
      return (data ?? []) as CalendarBlock[];
    },
  });

  const add = useMutation({
    mutationFn: async (block: NewCalendarBlock) => {
      const { error } = await supabase
        .from('calendar_blocks')
        .insert({ ...block, [ownerColumn]: ownerId as string } as never);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('calendar_blocks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { blocks: query.data ?? [], isLoading: query.isLoading, add, remove };
}

/**
 * When another artist or venue has marked themselves unavailable.
 * Dates and times only — never their note.
 */
export function useUnavailableTimes(profileType: Role, profileId?: string | null, owner?: string) {
  return useQuery({
    queryKey: ['unavailable-times', profileType, profileId, owner],
    enabled: !!profileId,
    staleTime: 30_000,
    queryFn: async (): Promise<BusySlot[]> => {
      const today = new Date();
      const { data, error } = await supabase.rpc('get_unavailable_times', {
        p_profile_type: profileType,
        p_profile_id: profileId as string,
        p_from: format(addDays(today, -1), 'yyyy-MM-dd'),
        p_to: format(addDays(today, 365), 'yyyy-MM-dd'),
      });
      if (error) throw error;
      return ((data ?? []) as BusySlot[]).map((slot) => ({ ...slot, kind: 'unavailable' as const, owner }));
    },
  });
}

export function blockToBusySlot(block: CalendarBlock): BusySlot {
  return { busy_date: block.block_date, start_time: block.start_time, end_time: block.end_time, kind: 'unavailable' };
}
