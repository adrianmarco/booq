import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(cents: number, currency = "USD"): string {
  const amount = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type DurationUnit = "minutes" | "hours" | "days" | "tbd";

export function durationToMinutes(value: number, unit: DurationUnit): number {
  const safeVal = Math.max(1, Math.round(value || 1));
  if (unit === "tbd") return 60;
  if (unit === "days") return Math.min(525600, safeVal * 1440);
  if (unit === "hours") return Math.min(525600, safeVal * 60);
  return Math.max(5, Math.min(525600, safeVal));
}

export function formatServiceDuration(svc: {
  duration_minutes?: number;
  duration_unit?: string | null;
  duration_value?: number | null;
}): string {
  if (svc.duration_unit === "tbd") return "To be discussed";
  if (svc.duration_unit === "days") {
    const n = svc.duration_value || Math.max(1, Math.round((svc.duration_minutes || 1440) / 1440));
    return `${n} ${n === 1 ? "day" : "days"}`;
  }
  if (svc.duration_unit === "hours") {
    const n = svc.duration_value || Math.max(1, Math.round((svc.duration_minutes || 60) / 60));
    return `${n} ${n === 1 ? "hour" : "hours"}`;
  }
  const mins = svc.duration_minutes || 60;
  if (mins >= 1440 && mins % 1440 === 0) {
    const d = mins / 1440;
    return `${d} ${d === 1 ? "day" : "days"}`;
  }
  if (mins >= 60 && mins % 60 === 0 && !svc.duration_unit) {
    const h = mins / 60;
    return `${h} ${h === 1 ? "hour" : "hours"}`;
  }
  return `${mins} min`;
}

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show"
  | "rescheduled";

export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "partially_paid"
  | "paid"
  | "refunded"
  | "failed";

/**
 * Valid state machine transitions for booking statuses.
 * Prevents invalid transitions (e.g., cancelled -> completed).
 */
export const VALID_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ["confirmed", "rescheduled", "cancelled"],
  confirmed: ["completed", "rescheduled", "cancelled", "no_show"],
  rescheduled: ["confirmed", "completed", "cancelled", "no_show"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function canTransitionBookingStatus(
  from: BookingStatus,
  to: BookingStatus
): boolean {
  if (from === to) return false;
  return VALID_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-800",
    dot: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmed",
    bg: "bg-[#EAF2E6] border-[#A9D48F]",
    text: "text-[#245C35]",
    dot: "bg-[#78B957]",
  },
  completed: {
    label: "Completed",
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-800",
    dot: "bg-emerald-600",
  },
  rescheduled: {
    label: "Rescheduled",
    bg: "bg-sky-50 border-sky-200",
    text: "text-sky-800",
    dot: "bg-sky-500",
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-rose-50 border-rose-200",
    text: "text-rose-800",
    dot: "bg-rose-500",
  },
  no_show: {
    label: "No Show",
    bg: "bg-slate-100 border-slate-200",
    text: "text-slate-700",
    dot: "bg-slate-500",
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; bg: string; text: string }
> = {
  unpaid: { label: "Unpaid", bg: "bg-slate-100 border-slate-200", text: "text-slate-700" },
  pending: { label: "Pending", bg: "bg-amber-50 border-amber-200", text: "text-amber-800" },
  partially_paid: { label: "Partial", bg: "bg-sky-50 border-sky-200", text: "text-sky-800" },
  paid: { label: "Paid", bg: "bg-[#EAF2E6] border-[#A9D48F]", text: "text-[#245C35]" },
  refunded: { label: "Refunded", bg: "bg-purple-50 border-purple-200", text: "text-purple-800" },
  failed: { label: "Failed", bg: "bg-rose-50 border-rose-200", text: "text-rose-800" },
};

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const BUSINESS_CATEGORIES = [
  "Clinic & Healthcare",
  "Beauty Salon & Spa",
  "Freelancer & Consultant",
  "Professional Services",
  "Fitness Studio & Wellness",
  "Education & Tutoring",
  "Photography & Creative",
  "Home & Auto Services",
  "Other Appointment Business",
];

export const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Manila",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export function generateIcsContent(params: {
  title: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
  uid: string;
}): string {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const esc = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//booq//All in One Booking System//EN",
    "BEGIN:VEVENT",
    `UID:${params.uid}@booq.com`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(params.startIso)}`,
    `DTEND:${fmt(params.endIso)}`,
    `SUMMARY:${esc(params.title)}`,
    `DESCRIPTION:${esc(params.description)}`,
    `LOCATION:${esc(params.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val == null ? "" : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
