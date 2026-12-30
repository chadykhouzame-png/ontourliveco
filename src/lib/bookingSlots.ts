/**
 * Booking time slots.
 *
 * A booking has a date, an optional start time and an optional end time
 * ("HH:MM", 24-hour). The same rules are enforced in the database by
 * `booking_slot_range` / `prevent_artist_double_booking`; keep them in step.
 *
 * - No start time: the booking takes the whole day.
 * - Start but no end: the booking runs to the end of that day.
 * - End at or before start: the booking runs past midnight into the next day.
 */
import { BookingRequest } from '@/types/database';

export interface BusySlot {
  busy_date: string;
  start_time: string | null;
  end_time: string | null;
  /** A confirmed booking (default) or time the owner marked as unavailable. */
  kind?: 'booking' | 'unavailable';
  /** Who the time belongs to when it differs from the list's owner, e.g. "This venue". */
  owner?: string;
}

export interface MinuteRange {
  start: number;
  end: number;
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)/;
const DAY = 1440;

export function parseTimeToMinutes(value?: string | null): number | null {
  if (!value) return null;
  const match = TIME_RE.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function dayIndex(date: string): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/** Absolute minute range a booking occupies. */
export function slotRange(date: string, start?: string | null, end?: string | null): MinuteRange {
  const base = dayIndex(date) * DAY;
  const s = parseTimeToMinutes(start);
  if (s === null) return { start: base, end: base + DAY };
  const e = parseTimeToMinutes(end);
  if (e === null) return { start: base + s, end: base + DAY };
  return { start: base + s, end: base + (e <= s ? e + DAY : e) };
}

export function rangesOverlap(a: MinuteRange, b: MinuteRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/** The first busy slot that clashes with the requested time, if any. */
export function findConflict(
  busy: BusySlot[],
  date: string,
  start?: string | null,
  end?: string | null,
): BusySlot | undefined {
  const wanted = slotRange(date, start, end);
  return busy.find((b) => rangesOverlap(wanted, slotRange(b.busy_date, b.start_time, b.end_time)));
}

export function formatTime(value?: string | null): string {
  const minutes = parseTimeToMinutes(value);
  if (minutes === null) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h < 12 ? 'am' : 'pm';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatMinuteOfDay(minutes: number): string {
  if (minutes >= DAY) return 'midnight';
  const h = Math.floor(minutes / 60);
  return formatTime(`${String(h).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);
}

/** "12:00 pm – 3:00 pm", "From 4:00 pm" or "All day". */
export function formatSlot(start?: string | null, end?: string | null): string {
  const s = parseTimeToMinutes(start);
  if (s === null) return 'All day';
  const e = parseTimeToMinutes(end);
  if (e === null) return `From ${formatTime(start)}`;
  return `${formatTime(start)} – ${formatTime(end)}${e <= s ? ' (next day)' : ''}`;
}

/** Checks the times typed into a booking form. Returns a message, or null when fine. */
export function validateSlotInput(start?: string | null, end?: string | null): string | null {
  if (end && !start) return 'Add a start time as well.';
  if (start && !end) return 'Add an end time so the rest of the day stays open for other bookings.';
  if (start && end && start === end) return 'The end time must be different from the start time.';
  return null;
}

/** Free gaps within one day, given the busy slots that touch it. */
export function freeWindows(date: string, busy: BusySlot[]): MinuteRange[] {
  const base = dayIndex(date) * DAY;
  const dayEnd = base + DAY;
  const taken = busy
    .map((b) => slotRange(b.busy_date, b.start_time, b.end_time))
    .filter((r) => r.start < dayEnd && r.end > base)
    .map((r) => ({ start: Math.max(r.start, base), end: Math.min(r.end, dayEnd) }))
    .sort((a, b) => a.start - b.start);

  const free: MinuteRange[] = [];
  let cursor = base;
  for (const r of taken) {
    if (r.start > cursor) free.push({ start: cursor - base, end: r.start - base });
    cursor = Math.max(cursor, r.end);
  }
  if (cursor < dayEnd) free.push({ start: cursor - base, end: DAY });
  return free;
}

/** Plain-words summary of what is still free on a day. */
export function describeFreeTime(date: string, busy: BusySlot[]): string {
  const touching = busy.filter((b) => {
    const r = slotRange(b.busy_date, b.start_time, b.end_time);
    const base = dayIndex(date) * DAY;
    return r.start < base + DAY && r.end > base;
  });
  if (touching.length === 0) return 'Nothing booked — free all day';
  const free = freeWindows(date, touching);
  if (free.length === 0) return 'Booked all day';
  const parts = free.map((w) => {
    if (w.start === 0) return `until ${formatMinuteOfDay(w.end)}`;
    if (w.end === DAY) return `from ${formatMinuteOfDay(w.start)}`;
    return `${formatMinuteOfDay(w.start)} – ${formatMinuteOfDay(w.end)}`;
  });
  return `Free ${parts.join(', ')}`;
}

export function bookingToBusySlot(b: Pick<BookingRequest, 'requested_date' | 'requested_time' | 'end_time'>): BusySlot {
  return { busy_date: b.requested_date, start_time: b.requested_time ?? null, end_time: b.end_time ?? null };
}

/** Bookings sorted by start time within a day (all-day first). */
export function sortBySlot<T extends Pick<BookingRequest, 'requested_time'>>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => (parseTimeToMinutes(a.requested_time) ?? -1) - (parseTimeToMinutes(b.requested_time) ?? -1),
  );
}

/**
 * Why a request awaiting a reply cannot be confirmed as it stands:
 * it overlaps a confirmed booking, or time marked as unavailable.
 */
export function pendingClash(
  booking: Pick<BookingRequest, 'requested_date' | 'requested_time' | 'end_time'>,
  confirmed: BusySlot[],
  unavailable: BusySlot[],
): 'booking' | 'unavailable' | null {
  if (findConflict(confirmed, booking.requested_date, booking.requested_time, booking.end_time)) return 'booking';
  if (findConflict(unavailable, booking.requested_date, booking.requested_time, booking.end_time)) return 'unavailable';
  return null;
}
