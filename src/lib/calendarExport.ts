/**
 * Builds a calendar file (.ics) for a confirmed booking so it can be added to
 * Apple, Google or Outlook calendars. Times are written as local "floating"
 * times: a 9 pm set shows as 9 pm wherever the file is opened, which matches
 * how booking times are stored (the venue's local time).
 */
import { parseTimeToMinutes } from '@/lib/bookingSlots';

export interface BookingIcsInput {
  id: string;
  date: string; // yyyy-MM-dd
  start?: string | null;
  end?: string | null;
  title: string;
  location?: string;
  description?: string;
  /** When the file was made; defaults to now. */
  stamp?: Date;
}

const pad = (n: number) => String(n).padStart(2, '0');

function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}`;
}

function clock(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;
}

function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

export function buildBookingIcs(input: BookingIcsInput): string {
  const start = parseTimeToMinutes(input.start);
  const end = parseTimeToMinutes(input.end);
  const stamp = (input.stamp ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  let when: string[];
  if (start === null) {
    // No times: the booking takes the whole day.
    when = [`DTSTART;VALUE=DATE:${shiftDate(input.date, 0)}`, `DTEND;VALUE=DATE:${shiftDate(input.date, 1)}`];
  } else if (end === null) {
    when = [`DTSTART:${shiftDate(input.date, 0)}T${clock(start)}`, `DTEND:${shiftDate(input.date, 1)}T000000`];
  } else {
    // An end at or before the start runs past midnight.
    when = [
      `DTSTART:${shiftDate(input.date, 0)}T${clock(start)}`,
      `DTEND:${shiftDate(input.date, end <= start ? 1 : 0)}T${clock(end)}`,
    ];
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//On Tour Live//Bookings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:booking-${input.id}@ontourlive.co`,
    `DTSTAMP:${stamp}`,
    ...when,
    `SUMMARY:${escapeText(input.title)}`,
    input.location ? `LOCATION:${escapeText(input.location)}` : null,
    input.description ? `DESCRIPTION:${escapeText(input.description)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n') + '\r\n';
}

export function downloadIcs(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
