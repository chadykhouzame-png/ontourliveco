import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import {
  BusySlot, describeFreeTime, findConflict, formatSlot, slotRange, rangesOverlap, validateSlotInput,
} from '@/lib/bookingSlots';

const DAY = '2027-03-12';
const booked12to3: BusySlot[] = [{ busy_date: DAY, start_time: '12:00', end_time: '15:00' }];

describe('booking time slots', () => {
  it('lets a venue book 4–7 when the artist is booked 12–3 the same day', () => {
    expect(findConflict(booked12to3, DAY, '16:00', '19:00')).toBeUndefined();
  });

  it('allows a booking that starts exactly when another ends', () => {
    expect(findConflict(booked12to3, DAY, '15:00', '17:00')).toBeUndefined();
  });

  it('refuses a booking that overlaps a confirmed one', () => {
    expect(findConflict(booked12to3, DAY, '14:00', '17:00')).toEqual(booked12to3[0]);
  });

  it('treats a booking without times as the whole day', () => {
    expect(findConflict(booked12to3, DAY, null, null)).toEqual(booked12to3[0]);
    const allDay: BusySlot[] = [{ busy_date: DAY, start_time: null, end_time: null }];
    expect(findConflict(allDay, DAY, '16:00', '19:00')).toEqual(allDay[0]);
    expect(findConflict(allDay, '2027-03-13', '16:00', '19:00')).toBeUndefined();
  });

  it('carries a late set past midnight into the next morning', () => {
    const late: BusySlot[] = [{ busy_date: DAY, start_time: '22:00', end_time: '02:00' }];
    expect(findConflict(late, '2027-03-13', '01:00', '03:00')).toEqual(late[0]);
    expect(findConflict(late, '2027-03-13', '02:00', '04:00')).toBeUndefined();
    expect(rangesOverlap(slotRange(DAY, '22:00', '02:00'), slotRange(DAY, '18:00', '21:00'))).toBe(false);
  });

  it('asks for both a start and an end time, or neither', () => {
    expect(validateSlotInput('', '')).toBeNull();
    expect(validateSlotInput('12:00', '15:00')).toBeNull();
    expect(validateSlotInput('12:00', '')).toMatch(/end time/);
    expect(validateSlotInput('', '15:00')).toMatch(/start time/);
  });

  it('describes times and what is still free', () => {
    expect(formatSlot('12:00', '15:00')).toBe('12:00 pm – 3:00 pm');
    expect(formatSlot(null, null)).toBe('All day');
    expect(describeFreeTime(DAY, booked12to3)).toBe('Free until 12:00 pm, from 3:00 pm');
    expect(describeFreeTime(DAY, [])).toBe('Nothing booked — free all day');
  });

  it('keeps the database rule in step: accepted bookings for one artist cannot overlap', () => {
    const dir = join(process.cwd(), 'drizzle/migrations');
    const file = readdirSync(dir).find((f) => f.includes('booking_time_slots_and_calendar'));
    const sql = readFileSync(join(dir, file as string), 'utf8');
    expect(sql).toContain('prevent_artist_double_booking');
    expect(sql).toContain("b.status = 'accepted'");
    expect(sql).toContain('ARTIST_SLOT_TAKEN');
    expect(sql).toMatch(/REVOKE EXECUTE ON FUNCTION public\.get_busy_slots\(text, uuid, date, date\) FROM PUBLIC, anon/);
  });
});
