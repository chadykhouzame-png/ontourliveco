import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays, addMonths, endOfMonth, endOfWeek, format, isBefore, isSameDay, isSameMonth,
  parseISO, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns';
import { AlertTriangle, Ban, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin, Megaphone, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookingRequest, EntertainmentRequest, TravelDate, BOOKING_STATUS_LABELS } from '@/types/database';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  bookingToBusySlot, describeFreeTime, findConflict, formatSlot, formatTime, pendingClash, sortBySlot, validateSlotInput,
} from '@/lib/bookingSlots';
import { blockToBusySlot, useCalendarBlocks } from '@/hooks/useCalendarBlocks';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface BookingCalendarProps {
  role: 'artist' | 'venue';
  bookings: BookingRequest[];
  travelDates?: TravelDate[];
  openSlots?: EntertainmentRequest[];
  onOpenBooking?: (booking: BookingRequest) => void;
  /** The artist's or venue's own id; enables marking days or times as unavailable. */
  ownerId?: string | null;
  /** Venue only: start posting an open slot for the chosen day. */
  onPostOpenSlot?: (date: Date) => void;
  /** Venue only: mark an open slot as filled or withdraw it. */
  onUpdateOpenSlot?: (slotId: string, status: 'filled' | 'cancelled') => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const BookingCalendar = ({
  role, bookings, travelDates = [], openSlots = [], onOpenBooking, ownerId, onPostOpenSlot, onUpdateOpenSlot,
}: BookingCalendarProps) => {
  const { toast } = useToast();
  const { blocks, add: addBlock, remove: removeBlock } = useCalendarBlocks(role, ownerId);
  const [blockFormOpen, setBlockFormOpen] = useState(false);
  const [blockAllDay, setBlockAllDay] = useState(true);
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');
  const [blockNote, setBlockNote] = useState('');
  const [month, setMonth] = useState<Date>(startOfMonth(new Date()));
  const [selected, setSelected] = useState<Date>(startOfDay(new Date()));

  const otherName = (b: BookingRequest) =>
    role === 'artist' ? b.venue?.venue_name || 'Venue' : b.artist?.artist_name || 'Artist';

  const byDay = useMemo(() => {
    const map: Record<string, { confirmed: BookingRequest[]; pending: BookingRequest[] }> = {};
    bookings.forEach((b) => {
      if (b.status !== 'accepted' && b.status !== 'completed' && b.status !== 'pending') return;
      const key = b.requested_date;
      if (!map[key]) map[key] = { confirmed: [], pending: [] };
      (b.status === 'pending' ? map[key].pending : map[key].confirmed).push(b);
    });
    Object.values(map).forEach((d) => {
      d.confirmed = sortBySlot(d.confirmed);
      d.pending = sortBySlot(d.pending);
    });
    return map;
  }, [bookings]);

  const blocksByDay = useMemo(() => {
    const map: Record<string, typeof blocks> = {};
    blocks.forEach((b) => { (map[b.block_date] ||= []).push(b); });
    return map;
  }, [blocks]);
  const unavailableBusy = useMemo(() => blocks.map(blockToBusySlot), [blocks]);
  const allConfirmed = useMemo(() => bookings.filter((b) => b.status === 'accepted'), [bookings]);

  /** Why a request awaiting a reply could not be confirmed as it stands. */
  const clashFor = (b: BookingRequest) =>
    pendingClash(
      b,
      // A venue can host several artists; only an artist's own bookings clash.
      role === 'artist' ? allConfirmed.filter((c) => c.id !== b.id).map(bookingToBusySlot) : [],
      unavailableBusy,
    );

  const travelFor = (key: string) => travelDates.find((t) => key >= t.start_date && key <= t.end_date);
  const openSlotsFor = (key: string) => openSlots.filter((s) => s.requested_date === key && s.status === 'open');

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    const list: Date[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) list.push(d);
    return list;
  }, [month]);

  const today = startOfDay(new Date());
  const selectedKey = format(selected, 'yyyy-MM-dd');
  const selectedDay = byDay[selectedKey] ?? { confirmed: [], pending: [] };
  const selectedTravel = travelFor(selectedKey);
  const selectedOpenSlots = openSlotsFor(selectedKey);
  const isPast = isBefore(selected, today);
  const confirmedBusy = selectedDay.confirmed.filter((b) => b.status === 'accepted').map(bookingToBusySlot);

  const selectedBlocks = blocksByDay[selectedKey] ?? [];

  const resetBlockForm = () => {
    setBlockFormOpen(false);
    setBlockAllDay(true);
    setBlockStart('');
    setBlockEnd('');
    setBlockNote('');
  };

  const blockProblem = (() => {
    if (!blockAllDay) {
      if (!blockStart || !blockEnd) return 'Add a start and an end time, or switch to all day.';
      const timeProblem = validateSlotInput(blockStart, blockEnd);
      if (timeProblem) return timeProblem;
    }
    const clash = findConflict(
      allConfirmed.map(bookingToBusySlot), selectedKey, blockAllDay ? null : blockStart, blockAllDay ? null : blockEnd,
    );
    if (clash) {
      return `You have a confirmed booking then (${formatSlot(clash.start_time, clash.end_time)}). Choose other times, or cancel that booking first.`;
    }
    return null;
  })();

  const submitBlock = async () => {
    if (blockProblem) return;
    try {
      await addBlock.mutateAsync({
        block_date: selectedKey,
        start_time: blockAllDay ? null : blockStart,
        end_time: blockAllDay ? null : blockEnd,
        note: blockNote.trim() || null,
      });
      toast({ title: 'Marked as unavailable', description: `${format(selected, 'EEEE d MMMM')} · ${formatSlot(blockAllDay ? null : blockStart, blockAllDay ? null : blockEnd)}` });
      resetBlockForm();
    } catch (error) {
      console.error('Failed to save unavailable time:', error);
      toast({ title: 'Could not save that', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const handleRemoveBlock = async (id: string) => {
    try {
      await removeBlock.mutateAsync(id);
      toast({ title: 'Time is open again' });
    } catch (error) {
      console.error('Failed to remove unavailable time:', error);
      toast({ title: 'Could not remove that', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const goToday = () => {
    setMonth(startOfMonth(new Date()));
    setSelected(today);
  };

  const renderBooking = (b: BookingRequest, pending: boolean) => (
    <li key={b.id}>
      <button
        type="button"
        onClick={() => onOpenBooking?.(b)}
        className={cn(
          'w-full text-left p-3 rounded-lg border transition-colors haptic focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          pending
            ? 'border-dashed border-border bg-transparent hover:bg-secondary/40'
            : 'border-primary/40 bg-primary/10 hover:bg-primary/15',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-sm truncate">{otherName(b)}</span>
          <Badge variant="outline" className="text-xs shrink-0">
            {pending ? 'Awaiting reply' : BOOKING_STATUS_LABELS[b.status]}
          </Badge>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          {formatSlot(b.requested_time, b.end_time)}
        </p>
        {pending && clashFor(b) && (
          <p className="flex items-start gap-1.5 text-xs text-destructive mt-1.5">
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            {clashFor(b) === 'booking'
              ? 'Overlaps a confirmed booking — it can only be confirmed for a different time.'
              : 'Overlaps time you marked as unavailable.'}
          </p>
        )}
      </button>
    </li>
  );

  return (
    <Card className="glass border-border/50 rounded-2xl overflow-hidden" data-testid="booking-calendar">
      <CardHeader className="border-b border-border/30 bg-secondary/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-primary" aria-hidden="true" />
              Your calendar
            </CardTitle>
            <CardDescription>
              {role === 'artist'
                ? 'Confirmed bookings, requests, travel dates and time off in one place'
                : 'Confirmed artists, requests, open slots and closed days in one place'}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={goToday}>Today</Button>
            <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="min-w-[8.5rem] text-center font-semibold" aria-live="polite">
              {format(month, 'MMMM yyyy')}
            </span>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 sm:p-4">
        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
          <div>
            <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground mb-1">
              {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const info = byDay[key];
                const travel = travelFor(key);
                const slots = openSlotsFor(key);
                const inMonth = isSameMonth(day, month);
                const isSelected = isSameDay(day, selected);
                const confirmed = info?.confirmed ?? [];
                const pending = info?.pending ?? [];
                const dayBlocks = blocksByDay[key] ?? [];
                const label = [
                  format(day, 'EEEE d MMMM'),
                  confirmed.length ? `${confirmed.length} confirmed` : null,
                  pending.length ? `${pending.length} awaiting reply` : null,
                  travel ? `in ${travel.city}` : null,
                  slots.length ? `${slots.length} open slot` : null,
                  dayBlocks.length ? 'marked unavailable' : null,
                ].filter(Boolean).join(', ');
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={label}
                    aria-pressed={isSelected}
                    onClick={() => { setSelected(day); if (!inMonth) setMonth(startOfMonth(day)); }}
                    className={cn(
                      'relative flex flex-col items-stretch gap-0.5 rounded-lg border p-1 sm:p-1.5 text-left min-h-[3.25rem] sm:min-h-[5.5rem] transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      inMonth ? 'border-border/50 bg-card/40' : 'border-transparent bg-transparent text-muted-foreground/60',
                      travel && inMonth && 'border-brand-glacier/50 bg-brand-glacier/10',
                      dayBlocks.length > 0 && inMonth && 'border-dashed border-muted-foreground/50 bg-muted/40',
                      isSelected && 'ring-2 ring-primary border-primary',
                      'hover:bg-secondary/50',
                    )}
                  >
                    <span className={cn(
                      'text-xs sm:text-sm font-medium leading-none self-start rounded-full px-1.5 py-1',
                      isSameDay(day, today) && 'bg-action text-action-foreground',
                    )}>
                      {format(day, 'd')}
                    </span>
                    {/* Desktop: named entries */}
                    <span className="hidden sm:flex flex-col gap-0.5 min-w-0">
                      {confirmed.slice(0, 2).map((b) => (
                        <span key={b.id} className="truncate rounded bg-primary/20 px-1 py-0.5 text-[11px] leading-tight text-foreground">
                          {b.requested_time ? `${formatTime(b.requested_time)} ` : ''}{otherName(b)}
                        </span>
                      ))}
                      {confirmed.length < 2 && pending.slice(0, 2 - confirmed.length).map((b) => (
                        <span key={b.id} className="truncate rounded border border-dashed border-border px-1 py-0.5 text-[11px] leading-tight text-muted-foreground">
                          {otherName(b)}
                        </span>
                      ))}
                      {confirmed.length + pending.length > 2 && (
                        <span className="text-[11px] text-muted-foreground">+{confirmed.length + pending.length - 2} more</span>
                      )}
                      {slots.length > 0 && confirmed.length + pending.length < 2 && (
                        <span className="truncate text-[11px] text-muted-foreground">Open slot</span>
                      )}
                      {dayBlocks.length > 0 && confirmed.length + pending.length < 2 && (
                        <span className="truncate text-[11px] text-muted-foreground">
                          {dayBlocks[0].start_time ? `Off ${formatTime(dayBlocks[0].start_time)}` : 'Unavailable'}
                        </span>
                      )}
                    </span>
                    {/* Phone: dots */}
                    <span className="flex sm:hidden gap-0.5 px-1" aria-hidden="true">
                      {confirmed.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      {pending.length > 0 && <span className="w-1.5 h-1.5 rounded-full border border-muted-foreground" />}
                      {slots.length > 0 && <span className="w-1.5 h-1.5 rounded-sm bg-muted-foreground" />}
                      {dayBlocks.length > 0 && <span className="w-1.5 h-0.5 self-center rounded bg-muted-foreground" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary/40" /> Confirmed</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-dashed border-muted-foreground" /> Awaiting reply</span>
              {role === 'artist' && (
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-brand-glacier/60 bg-brand-glacier/20" /> Travelling</span>
              )}
              {role === 'venue' && (
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-muted-foreground" /> Open slot</span>
              )}
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-dashed border-muted-foreground/60 bg-muted/60" /> Unavailable</span>
            </div>
          </div>

          <section aria-label="Selected day" className="p-4 rounded-xl bg-secondary/30 border border-border/50">
            <h3 className="font-semibold">{format(selected, 'EEEE, d MMMM yyyy')}</h3>
            <p className="text-sm text-muted-foreground mt-0.5 mb-3">{describeFreeTime(selectedKey, [...confirmedBusy, ...unavailableBusy])}</p>

            {selectedTravel && (
              <p className="flex items-center gap-2 text-sm mb-3 p-2.5 rounded-lg border border-brand-glacier/40 bg-brand-glacier/10">
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  In {selectedTravel.city} ({format(parseISO(selectedTravel.start_date), 'd MMM')} – {format(parseISO(selectedTravel.end_date), 'd MMM')})
                  {selectedTravel.is_available ? ' · open to bookings' : ' · not taking bookings'}
                </span>
              </p>
            )}

            {selectedDay.confirmed.length > 0 && (
              <>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Confirmed</h4>
                <ul className="space-y-2 mb-3">{selectedDay.confirmed.map((b) => renderBooking(b, false))}</ul>
              </>
            )}
            {selectedDay.pending.length > 0 && (
              <>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Awaiting reply</h4>
                <ul className="space-y-2 mb-3">{selectedDay.pending.map((b) => renderBooking(b, true))}</ul>
              </>
            )}
            {selectedOpenSlots.length > 0 && (
              <>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Open slots you posted</h4>
                <ul className="space-y-2 mb-3">
                  {selectedOpenSlots.map((s) => (
                    <li key={s.id} className="p-3 rounded-lg border border-border/60 text-sm">
                      <span className="flex items-center gap-2">
                        <Megaphone className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        {formatSlot(s.start_time, s.end_time)}
                      </span>
                      {onUpdateOpenSlot && (
                        <span className="flex flex-wrap gap-2 mt-2">
                          <Button size="sm" variant="outline" onClick={() => onUpdateOpenSlot(s.id, 'filled')}>
                            Mark as filled
                          </Button>
                          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => onUpdateOpenSlot(s.id, 'cancelled')}>
                            Withdraw
                          </Button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {selectedBlocks.length > 0 && (
              <>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Marked unavailable</h4>
                <ul className="space-y-2 mb-3">
                  {selectedBlocks.map((block) => (
                    <li key={block.id} className="flex items-start justify-between gap-2 p-3 rounded-lg border border-dashed border-muted-foreground/50 bg-muted/40 text-sm">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <Ban className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                          {formatSlot(block.start_time, block.end_time)}
                        </span>
                        {block.note && <span className="block text-xs text-muted-foreground mt-1 break-words">{block.note}</span>}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0"
                        aria-label={`Remove unavailable time ${formatSlot(block.start_time, block.end_time)}`}
                        disabled={removeBlock.isPending}
                        onClick={() => handleRemoveBlock(block.id)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {!isPast && ownerId && blockFormOpen && (
              <form
                className="space-y-3 p-3 mb-3 rounded-lg border border-border/60 bg-card/60"
                onSubmit={(e) => { e.preventDefault(); submitBlock(); }}
              >
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="block-all-day">Unavailable all day</Label>
                  <Switch id="block-all-day" checked={blockAllDay} onCheckedChange={setBlockAllDay} />
                </div>
                {!blockAllDay && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="block-start">From</Label>
                      <Input id="block-start" type="time" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="block-end">Until</Label>
                      <Input id="block-end" type="time" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} />
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="block-note">Note (only you see this)</Label>
                  <Input id="block-note" maxLength={200} value={blockNote} onChange={(e) => setBlockNote(e.target.value)} placeholder="e.g. Travelling, private event" />
                </div>
                {blockProblem && (blockAllDay || (blockStart && blockEnd)) && (
                  <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{blockProblem}</span>
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={!!blockProblem || addBlock.isPending}>
                    {addBlock.isPending ? 'Saving…' : 'Save'}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={resetBlockForm}>Never mind</Button>
                </div>
              </form>
            )}

            {!isPast && (
              <div className="flex flex-wrap gap-2 pt-1">
                {role === 'venue' ? (
                  <>
                    <Button asChild size="sm">
                      <Link to={`/search?date=${selectedKey}`}>Find artists for this date</Link>
                    </Button>
                    {onPostOpenSlot && (
                      <Button size="sm" variant="outline" onClick={() => onPostOpenSlot(selected)}>
                        Post an open slot
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button asChild size="sm">
                      <Link to="/search/venues">Find venues</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/artist/travel">Add travel dates</Link>
                    </Button>
                  </>
                )}
                {ownerId && !blockFormOpen && (
                  <Button size="sm" variant="outline" onClick={() => setBlockFormOpen(true)}>
                    <Ban className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    Mark unavailable
                  </Button>
                )}
              </div>
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
};

export default BookingCalendar;
