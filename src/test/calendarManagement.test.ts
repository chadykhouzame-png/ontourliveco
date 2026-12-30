import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BusySlot, pendingClash } from '@/lib/bookingSlots';
import { getSlotProblem } from '@/components/BookingTimeFields';
import { buildBookingIcs } from '@/lib/calendarExport';

const DAY = '2027-03-12';
const date = new Date(2027, 2, 12);
const stamp = new Date('2027-01-01T00:00:00Z');

describe('unavailable times', () => {
  const off: BusySlot[] = [{ busy_date: DAY, start_time: '12:00', end_time: '15:00', kind: 'unavailable' }];

  it('stops a request that overlaps time an artist marked unavailable', () => {
    expect(getSlotProblem(date, '14:00', '17:00', off, 'This artist')).toContain('This artist is unavailable then');
  });

  it('still lets the rest of the day be requested', () => {
    expect(getSlotProblem(date, '16:00', '19:00', off, 'This artist')).toBeNull();
  });

  it('names the venue when the venue is the one unavailable', () => {
    const venueOff: BusySlot[] = [{ busy_date: DAY, start_time: null, end_time: null, kind: 'unavailable', owner: 'This venue' }];
    expect(getSlotProblem(date, '20:00', '23:00', venueOff, 'You')).toContain('This venue is unavailable then (All day)');
  });

  it('keeps the confirmed-booking wording for bookings', () => {
    const booked: BusySlot[] = [{ busy_date: DAY, start_time: '12:00', end_time: '15:00' }];
    expect(getSlotProblem(date, '14:00', '17:00', booked, 'This artist')).toContain('already has a confirmed booking');
  });
});

describe('requests awaiting a reply', () => {
  const request = { requested_date: DAY, requested_time: '14:00', end_time: '17:00' };

  it('flags a request that overlaps a confirmed booking', () => {
    expect(pendingClash(request, [{ busy_date: DAY, start_time: '12:00', end_time: '15:00' }], [])).toBe('booking');
  });

  it('flags a request that overlaps unavailable time', () => {
    expect(pendingClash(request, [], [{ busy_date: DAY, start_time: null, end_time: null }])).toBe('unavailable');
  });

  it('leaves a request in a free part of the day alone', () => {
    expect(pendingClash(request, [{ busy_date: DAY, start_time: '09:00', end_time: '14:00' }], [])).toBeNull();
  });
});

describe('add to calendar file', () => {
  const base = { id: 'abc', date: DAY, title: 'DJ Test at The Room, Sydney', stamp };

  it('writes the start and end as local times on the booking date', () => {
    const ics = buildBookingIcs({ ...base, start: '12:00', end: '15:00', location: 'The Room, Sydney' });
    expect(ics).toContain('DTSTART:20270312T120000');
    expect(ics).toContain('DTEND:20270312T150000');
    expect(ics).toContain('SUMMARY:DJ Test at The Room\\, Sydney');
    expect(ics).toContain('LOCATION:The Room\\, Sydney');
    expect(ics).toContain('UID:booking-abc@ontourlive.co');
  });

  it('ends a late set on the next day', () => {
    const ics = buildBookingIcs({ ...base, start: '22:00', end: '02:00' });
    expect(ics).toContain('DTSTART:20270312T220000');
    expect(ics).toContain('DTEND:20270313T020000');
  });

  it('makes a booking without times an all-day entry', () => {
    const ics = buildBookingIcs({ ...base });
    expect(ics).toContain('DTSTART;VALUE=DATE:20270312');
    expect(ics).toContain('DTEND;VALUE=DATE:20270313');
  });

  it('rolls over month ends', () => {
    expect(buildBookingIcs({ ...base, date: '2027-01-31', start: '23:00', end: '01:00' })).toContain('DTEND:20270201T010000');
  });
});

describe('unavailable times privacy', () => {
  const sql = readFileSync('drizzle/migrations/0003_calendar_unavailable_times.sql', 'utf8');

  it('shares only dates and times with other members, never the note', () => {
    const fn = sql.slice(sql.indexOf('FUNCTION public.get_unavailable_times'), sql.indexOf('REVOKE ALL ON FUNCTION public.get_unavailable_times'));
    expect(fn).toContain('SELECT c.block_date, c.start_time, c.end_time');
    expect(fn).not.toContain('note');
  });

  it('keeps signed-out visitors out', () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.get_unavailable_times\([^)]*\) FROM PUBLIC, anon/);
    expect(sql).not.toMatch(/GRANT[^;]*calendar_blocks[^;]*anon/);
  });
});
