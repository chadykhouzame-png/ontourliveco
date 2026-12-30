import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays, addMonths, endOfMonth, endOfWeek, format, isBefore, isSameDay, isSameMonth,
  parseISO, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin, Megaphone } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookingRequest, EntertainmentRequest, TravelDate, BOOKING_STATUS_LABELS } from '@/types/database';
import { bookingToBusySlot, describeFreeTime, formatSlot, formatTime, sortBySlot } from '@/lib/bookingSlots';
import { cn } from '@/lib/utils';

interface BookingCalendarProps {
  role: 'artist' | 'venue';
  bookings: BookingRequest[];
  travelDates?: TravelDate[];
  openSlots?: EntertainmentRequest[];
  onOpenBooking?: (booking: BookingRequest) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const BookingCalendar = ({ role, bookings, travelDates = [], openSlots = [], onOpenBooking }: BookingCalendarProps) => {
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
                ? 'Confirmed bookings, requests and travel dates in one place'
                : 'Confirmed artists, requests and open slots in one place'}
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
                const label = [
                  format(day, 'EEEE d MMMM'),
                  confirmed.length ? `${confirmed.length} confirmed` : null,
                  pending.length ? `${pending.length} awaiting reply` : null,
                  travel ? `in ${travel.city}` : null,
                  slots.length ? `${slots.length} open slot` : null,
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
                    </span>
                    {/* Phone: dots */}
                    <span className="flex sm:hidden gap-0.5 px-1" aria-hidden="true">
                      {confirmed.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      {pending.length > 0 && <span className="w-1.5 h-1.5 rounded-full border border-muted-foreground" />}
                      {slots.length > 0 && <span className="w-1.5 h-1.5 rounded-sm bg-muted-foreground" />}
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
            </div>
          </div>

          <section aria-label="Selected day" className="p-4 rounded-xl bg-secondary/30 border border-border/50">
            <h3 className="font-semibold">{format(selected, 'EEEE, d MMMM yyyy')}</h3>
            <p className="text-sm text-muted-foreground mt-0.5 mb-3">{describeFreeTime(selectedKey, confirmedBusy)}</p>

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
                    <li key={s.id} className="flex items-center gap-2 p-3 rounded-lg border border-border/60 text-sm">
                      <Megaphone className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {formatSlot(s.start_time, s.end_time)}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {!isPast && (
              <div className="flex flex-wrap gap-2 pt-1">
                {role === 'venue' ? (
                  <Button asChild size="sm">
                    <Link to={`/search?date=${selectedKey}`}>Find artists for this date</Link>
                  </Button>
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
              </div>
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
};

export default BookingCalendar;
