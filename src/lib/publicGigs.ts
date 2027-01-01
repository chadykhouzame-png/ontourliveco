import { z } from 'zod';
import { format } from 'date-fns';

export function gigVisibility(artistApproved: boolean, venueApproved: boolean) {
  if (artistApproved && venueApproved) return 'Public';
  if (artistApproved) return 'Waiting for venue approval';
  if (venueApproved) return 'Waiting for artist approval';
  return 'Private';
}
export const addedGigSchema = z.object({
  venue_id: z.string().uuid('Choose a registered venue'),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').refine(v => v >= format(new Date(), 'yyyy-MM-dd'), 'Choose today or a future date'),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a start time'),
  end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid end time').or(z.literal('')),
  ticket_url: z.string().trim().max(500).url('Enter a valid ticket link').refine(v => v.startsWith('https://'), 'Use an https:// ticket link').or(z.literal('')),
});
