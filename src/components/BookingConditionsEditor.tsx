import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getErrorToast } from '@/lib/errorHandler';
import BookingConditionsFields from '@/components/BookingConditionsFields';
import { termsFromBooking, termsToBookingColumns, type BookingTerms } from '@/lib/bookingTerms';
import type { BookingRequest } from '@/types/database';

/** Lets the artist change the conditions on one waiting request; the venue then has to accept them. */
export default function BookingConditionsEditor({ booking }: { booking: BookingRequest }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<BookingTerms>(() => termsFromBooking(booking));
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => { setDraft(termsFromBooking(booking)); setOpen(true); }}
      >
        Change conditions for this booking
      </Button>
    );
  }

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('booking_requests')
      .update(termsToBookingColumns(draft) as any)
      .eq('id', booking.id);
    setSaving(false);
    if (error) {
      toast(getErrorToast(error, 'update-booking-conditions'));
      return;
    }
    toast({
      title: 'Conditions updated',
      description: 'The venue now needs to accept the new conditions.',
    });
    setOpen(false);
  };

  return (
    <div className="space-y-4 rounded-xl border border-border/50 p-4">
      <BookingConditionsFields value={draft} onChange={setDraft} idPrefix={`booking-terms-${booking.id}`} />
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save conditions'}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
