import { format } from 'date-fns';
import { AlertTriangle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BusySlot, describeFreeTime, findConflict, formatSlot, validateSlotInput } from '@/lib/bookingSlots';

interface BookingTimeFieldsProps {
  date?: Date;
  start: string;
  end: string;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
  busySlots: BusySlot[];
  /** Who the busy times belong to, e.g. "This artist" or "You". */
  busyOwner: string;
}

/** The reason a booking form cannot be sent with these times, or null when it can. */
export function getSlotProblem(
  date: Date | undefined,
  start: string,
  end: string,
  busySlots: BusySlot[],
  busyOwner: string,
): string | null {
  const inputProblem = validateSlotInput(start, end);
  if (inputProblem) return inputProblem;
  if (!date) return null;
  const clash = findConflict(busySlots, format(date, 'yyyy-MM-dd'), start || null, end || null);
  if (!clash) return null;
  const owner = clash.owner ?? busyOwner;
  const when = formatSlot(clash.start_time, clash.end_time);
  if (clash.kind === 'unavailable') {
    return owner === 'You'
      ? `You marked that time as unavailable (${when}). Choose a time that doesn't overlap.`
      : `${owner} is unavailable then (${when}). Choose a time that doesn't overlap.`;
  }
  const verb = owner === 'You' ? 'already have' : 'already has';
  return `${owner} ${verb} a confirmed booking then (${when}). Choose a time that doesn't overlap.`;
}

const BookingTimeFields = ({ date, start, end, onStartChange, onEndChange, busySlots, busyOwner }: BookingTimeFieldsProps) => {
  const problem = getSlotProblem(date, start, end, busySlots, busyOwner);
  const dayKey = date ? format(date, 'yyyy-MM-dd') : null;
  const dayBusy = dayKey ? busySlots.filter((b) => b.busy_date === dayKey) : [];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="booking-start-time">Start time</Label>
          <Input id="booking-start-time" type="time" value={start} onChange={(e) => onStartChange(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="booking-end-time">End time</Label>
          <Input id="booking-end-time" type="time" value={end} onChange={(e) => onEndChange(e.target.value)} />
        </div>
      </div>
      {dayKey && dayBusy.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {dayBusy.some((b) => b.kind === 'unavailable') ? 'Not available that day:' : 'Already booked that day:'} {dayBusy.map((b) => formatSlot(b.start_time, b.end_time)).join(', ')}.{' '}
          {describeFreeTime(dayKey, busySlots)}.
        </p>
      )}
      {problem ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{problem}</span>
        </p>
      ) : (
        !start && (
          <p className="text-xs text-muted-foreground">
            Leave the times empty to request the whole day.
          </p>
        )
      )}
    </div>
  );
};

export default BookingTimeFields;
