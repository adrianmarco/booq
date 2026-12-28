import { fromZonedTime, toZonedTime } from "date-fns-tz";

export interface BusinessHourRow {
  day_of_week: number;
  is_open: boolean;
  open_time: string; // "09:00:00" or "09:00"
  close_time: string;
  break_start?: string | null;
  break_end?: string | null;
}

export interface StaffAvailabilityRow {
  staff_id: string;
  day_of_week: number;
  is_available: boolean;
  start_time: string;
  end_time: string;
  break_start?: string | null;
  break_end?: string | null;
}

export interface BusyInterval {
  staff_id: string | null;
  start_at: string;
  end_at: string;
  source?: string;
}

export interface AvailableSlot {
  startIso: string;
  endIso: string;
  label: string;
  availableStaffIds: string[];
}

function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatMinutesToLabel(totalMinutes: number): string {
  const h24 = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Computes available appointment slots for a given date (YYYY-MM-DD) in the business's timezone.
 * Respects business hours, staff availability, breaks, duration + buffer, min/max advance notice,
 * existing bookings, and blocked times.
 */
export function computeAvailableSlots(params: {
  dateStr: string; // YYYY-MM-DD
  timezone: string;
  durationMinutes: number;
  bufferMinutes: number;
  slotIntervalMinutes: number;
  minAdvanceHours: number;
  maxAdvanceDays: number;
  businessHours: BusinessHourRow[];
  staffIds: string[];
  staffAvailability: StaffAvailabilityRow[];
  busyIntervals: BusyInterval[];
  now?: Date;
}): AvailableSlot[] {
  const {
    dateStr,
    timezone,
    durationMinutes,
    bufferMinutes,
    slotIntervalMinutes,
    minAdvanceHours,
    maxAdvanceDays,
    businessHours,
    staffIds,
    staffAvailability,
    busyIntervals,
  } = params;

  const now = params.now ?? new Date();
  const minStartMs = now.getTime() + minAdvanceHours * 3600 * 1000;
  const maxStartMs = now.getTime() + maxAdvanceDays * 86400 * 1000;

  // Determine day of week in business timezone
  const noonUtc = fromZonedTime(`${dateStr}T12:00:00`, timezone);
  const zonedNoon = toZonedTime(noonUtc, timezone);
  const dayOfWeek = zonedNoon.getDay();

  const bizHour = businessHours.find((h) => h.day_of_week === dayOfWeek);
  if (!bizHour || !bizHour.is_open) return [];

  const openMin = parseTimeToMinutes(bizHour.open_time);
  const closeMin = parseTimeToMinutes(bizHour.close_time);
  const bizBreakStart = bizHour.break_start
    ? parseTimeToMinutes(bizHour.break_start)
    : null;
  const bizBreakEnd = bizHour.break_end
    ? parseTimeToMinutes(bizHour.break_end)
    : null;

  if (closeMin <= openMin) return [];

  const parsedBusy = busyIntervals.map((b) => ({
    staff_id: b.staff_id,
    startMs: new Date(b.start_at).getTime(),
    endMs: new Date(b.end_at).getTime(),
  }));

  const step = Math.max(5, slotIntervalMinutes || 30);
  const totalOccupiedMin = durationMinutes + bufferMinutes;
  const slots: AvailableSlot[] = [];

  for (
    let startMin = openMin;
    startMin + durationMinutes <= closeMin;
    startMin += step
  ) {
    const endMin = startMin + durationMinutes;

    // Respect business break
    if (
      bizBreakStart !== null &&
      bizBreakEnd !== null &&
      intervalsOverlap(startMin, endMin, bizBreakStart, bizBreakEnd)
    ) {
      continue;
    }

    const hh = String(Math.floor(startMin / 60)).padStart(2, "0");
    const mm = String(startMin % 60).padStart(2, "0");
    const slotStartUtc = fromZonedTime(`${dateStr}T${hh}:${mm}:00`, timezone);
    const slotStartMs = slotStartUtc.getTime();
    const slotEndMs = slotStartMs + durationMinutes * 60 * 1000;
    const slotBufferEndMs = slotStartMs + totalOccupiedMin * 60 * 1000;

    // Check advance notice & max advance window
    if (slotStartMs < minStartMs || slotStartMs > maxStartMs) {
      continue;
    }

    // Check business-wide blocked times (staff_id === null)
    const bizBlocked = parsedBusy.some(
      (b) =>
        b.staff_id === null &&
        intervalsOverlap(slotStartMs, slotBufferEndMs, b.startMs, b.endMs)
    );
    if (bizBlocked) continue;

    // If no staff exist yet, allow business-level slot if not blocked
    if (staffIds.length === 0) {
      slots.push({
        startIso: slotStartUtc.toISOString(),
        endIso: new Date(slotEndMs).toISOString(),
        label: formatMinutesToLabel(startMin),
        availableStaffIds: [],
      });
      continue;
    }

    // Check which candidate staff members are free for this slot
    const freeStaff: string[] = [];
    for (const sid of staffIds) {
      const sAvail = staffAvailability.find(
        (a) => a.staff_id === sid && a.day_of_week === dayOfWeek
      );

      // If staff has explicit availability configured for this day, check it
      if (sAvail) {
        if (!sAvail.is_available) continue;
        const sStart = parseTimeToMinutes(sAvail.start_time);
        const sEnd = parseTimeToMinutes(sAvail.end_time);
        if (startMin < sStart || endMin > sEnd) continue;
        if (sAvail.break_start && sAvail.break_end) {
          const sbStart = parseTimeToMinutes(sAvail.break_start);
          const sbEnd = parseTimeToMinutes(sAvail.break_end);
          if (intervalsOverlap(startMin, endMin, sbStart, sbEnd)) continue;
        }
      }

      // Check existing bookings & staff-specific blocked times
      const staffBusy = parsedBusy.some(
        (b) =>
          b.staff_id === sid &&
          intervalsOverlap(slotStartMs, slotBufferEndMs, b.startMs, b.endMs)
      );
      if (!staffBusy) {
        freeStaff.push(sid);
      }
    }

    if (freeStaff.length > 0) {
      slots.push({
        startIso: slotStartUtc.toISOString(),
        endIso: new Date(slotEndMs).toISOString(),
        label: formatMinutesToLabel(startMin),
        availableStaffIds: freeStaff,
      });
    }
  }

  return slots;
}
