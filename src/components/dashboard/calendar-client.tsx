"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { RollingText } from "@/components/motion/motion-primitives";
import { BOOKING_STATUS_META, type BookingStatus } from "@/lib/utils";

interface CalendarClientProps {
  bookings: any[];
  staff: Array<{ id: string; full_name: string; job_title: string }>;
  blockedTimes: any[];
}

export function CalendarClient({
  bookings,
  staff,
  blockedTimes,
}: CalendarClientProps) {
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [staffFilter, setStaffFilter] = useState("all");

  const visibleBookings = useMemo(
    () =>
      bookings.filter((b) =>
        staffFilter === "all" ? true : b.staff_id === staffFilter
      ),
    [bookings, staffFilter]
  );

  function shiftDate(delta: number) {
    const next = new Date(anchor);
    if (view === "day") next.setDate(next.getDate() + delta);
    else if (view === "week") next.setDate(next.getDate() + delta * 7);
    else next.setMonth(next.getMonth() + delta);
    setAnchor(next);
  }

  const days = useMemo(() => {
    const list: Date[] = [];
    if (view === "day") {
      list.push(new Date(anchor));
    } else if (view === "week") {
      const start = new Date(anchor);
      start.setDate(anchor.getDate() - anchor.getDay());
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        list.push(d);
      }
    } else {
      const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      const start = new Date(first);
      start.setDate(first.getDate() - first.getDay());
      for (let i = 0; i < 35; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        list.push(d);
      }
    }
    return list;
  }, [anchor, view]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Calendar"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Business-wide and staff-specific appointment schedules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="h-9 w-full sm:w-44 text-xs"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
          >
            <option value="all">All Staff</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </Select>

          <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-white p-0.5 text-xs">
            {(["day", "week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded-[7px] px-3 py-1.5 font-semibold capitalize cursor-pointer ${
                  view === v
                    ? "bg-[#245C35] text-white"
                    : "text-[#69766B] hover:text-[#17251B]"
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <Link href="/dashboard/bookings">
            <Button size="sm">
              <Plus className="h-4 w-4" /> New Booking
            </Button>
          </Link>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shiftDate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={() => shiftDate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="sm:ml-2 font-heading text-base sm:text-lg font-bold text-[#17251B]">
            {anchor.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
              ...(view === "day" ? { day: "numeric" } : {}),
            })}
          </h2>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div
            className={`grid gap-2 ${
              view === "day" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-7"
            }`}
          >
            {days.map((d) => {
              const key = d.toISOString().slice(0, 10);
              const isToday = key === new Date().toISOString().slice(0, 10);
              const dayBookings = visibleBookings.filter(
                (b) => b.start_at.slice(0, 10) === key
              );
              const dayBlocked = blockedTimes.filter(
                (bt) => bt.start_at.slice(0, 10) === key
              );
              return (
                <div
                  key={key}
                  className={`min-h-[130px] rounded-[10px] border p-2.5 ${
                    isToday
                      ? "border-[#78B957] bg-[#EAF2E6]/40"
                      : "border-[#E3E9E1] bg-white"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#69766B]">
                      {d.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full font-bold ${
                        isToday ? "bg-[#245C35] text-white" : "text-[#17251B]"
                      }`}
                    >
                      {d.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {dayBlocked.map((bt) => (
                      <div
                        key={bt.id}
                        className="rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
                      >
                        Blocked: {bt.title}
                      </div>
                    ))}
                    {dayBookings.map((b) => {
                      const meta =
                        BOOKING_STATUS_META[b.status as BookingStatus] ||
                        BOOKING_STATUS_META.confirmed;
                      return (
                        <Link
                          key={b.id}
                          href={`/dashboard/bookings?id=${b.id}`}
                          className={`block rounded-md border px-2 py-1.5 text-[11px] transition-opacity hover:opacity-85 ${meta.bg} ${meta.text}`}
                        >
                          <p className="font-bold truncate">
                            {new Date(b.start_at).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}{" "}
                            · {b.customer?.full_name || "Guest"}
                          </p>
                          <p className="truncate opacity-80">
                            {b.service?.name || "Appointment"}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
