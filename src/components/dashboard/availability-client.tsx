"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Save, Loader2, CalendarOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { RollingText } from "@/components/motion/motion-primitives";
import { DAY_NAMES } from "@/lib/utils";

interface AvailabilityClientProps {
  businessId: string;
  canManageAll: boolean;
  initialHours: any[];
  staff: Array<{ id: string; full_name: string; job_title: string; user_id: string | null }>;
  initialStaffAvail: any[];
  initialBlocked: any[];
}

export function AvailabilityClient({
  businessId,
  canManageAll,
  initialHours,
  staff,
  initialStaffAvail,
  initialBlocked,
}: AvailabilityClientProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [hours, setHours] = useState(
    DAY_NAMES.map((_, i) => {
      const found = initialHours.find((h) => h.day_of_week === i);
      return {
        day_of_week: i,
        is_open: found ? found.is_open : i !== 0,
        open_time: found ? String(found.open_time).slice(0, 5) : "09:00",
        close_time: found ? String(found.close_time).slice(0, 5) : "17:00",
        break_start: found?.break_start ? String(found.break_start).slice(0, 5) : "",
        break_end: found?.break_end ? String(found.break_end).slice(0, 5) : "",
      };
    })
  );

  // Staff weekly hours
  const [selectedStaffId, setSelectedStaffId] = useState(staff[0]?.id || "");
  const [staffAvailMap, setStaffAvailMap] = useState<Record<string, any[]>>(() => {
    const map: Record<string, any[]> = {};
    for (const s of staff) {
      map[s.id] = DAY_NAMES.map((_, i) => {
        const found = initialStaffAvail.find(
          (a) => a.staff_id === s.id && a.day_of_week === i
        );
        return {
          day_of_week: i,
          is_available: found ? found.is_available : i !== 0,
          start_time: found ? String(found.start_time).slice(0, 5) : "09:00",
          end_time: found ? String(found.end_time).slice(0, 5) : "17:00",
        };
      });
    }
    return map;
  });

  // Blocked times
  const [blocked, setBlocked] = useState(initialBlocked);
  const [blockTitle, setBlockTitle] = useState("");
  const [blockStaffId, setBlockStaffId] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");

  async function saveBusinessHours() {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("business_hours").upsert(
        hours.map((h) => ({
          business_id: businessId,
          day_of_week: h.day_of_week,
          is_open: h.is_open,
          open_time: h.open_time,
          close_time: h.close_time,
          break_start: h.break_start || null,
          break_end: h.break_end || null,
        })),
        { onConflict: "business_id,day_of_week" }
      );
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Business operating hours updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveStaffHours() {
    if (!selectedStaffId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const rows = (staffAvailMap[selectedStaffId] || []).map((r) => ({
        business_id: businessId,
        staff_id: selectedStaffId,
        day_of_week: r.day_of_week,
        is_available: r.is_available,
        start_time: r.start_time,
        end_time: r.end_time,
      }));
      const { error } = await supabase
        .from("staff_availability")
        .upsert(rows, { onConflict: "staff_id,day_of_week" });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Staff availability updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function addBlockedTime(e: React.FormEvent) {
    e.preventDefault();
    if (!blockTitle.trim() || !blockStart || !blockEnd) {
      toast.error("Please enter a title, start time, and end time.");
      return;
    }
    if (new Date(blockEnd) <= new Date(blockStart)) {
      toast.error("End time must be after start time.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("blocked_times")
        .insert({
          business_id: businessId,
          staff_id: blockStaffId || null,
          title: blockTitle.trim(),
          start_at: new Date(blockStart).toISOString(),
          end_at: new Date(blockEnd).toISOString(),
        })
        .select("*, staff:staff_profiles(full_name)")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setBlocked((prev) => [
        ...prev,
        { ...data, staff: Array.isArray(data.staff) ? data.staff[0] : data.staff },
      ]);
      setBlockTitle("");
      setBlockStart("");
      setBlockEnd("");
      toast.success("Blocked time added");
    } finally {
      setSaving(false);
    }
  }

  async function removeBlockedTime(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("blocked_times").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setBlocked((prev) => prev.filter((b) => b.id !== id));
    toast.success("Blocked time removed");
  }

  const activeStaffHours = staffAvailMap[selectedStaffId] || [];

  return (
    <div className="space-y-6">
      <div>
        <RollingText
          as="h1"
          tier="heading"
          text="Availability & Hours"
          className="font-heading text-2xl font-extrabold text-[#17251B]"
        />
        <p className="text-sm text-[#69766B]">
          Configure weekly operating hours, breaks, individual staff schedules, and blocked dates.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Business Operating Hours */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Business Operating Hours</CardTitle>
              <CardDescription>Default weekly open hours and breaks</CardDescription>
            </div>
            {canManageAll && (
              <Button size="sm" onClick={saveBusinessHours} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Hours
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {hours.map((h, idx) => (
              <div
                key={h.day_of_week}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] px-3.5 py-2.5"
              >
                <label className="flex w-28 items-center gap-2 text-xs font-semibold text-[#17251B] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageAll}
                    checked={h.is_open}
                    onChange={(e) => {
                      const next = [...hours];
                      next[idx] = { ...h, is_open: e.target.checked };
                      setHours(next);
                    }}
                    className="h-4 w-4 accent-[#245C35]"
                  />
                  {DAY_NAMES[h.day_of_week]}
                </label>
                {h.is_open ? (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <Input
                      type="time"
                      disabled={!canManageAll}
                      className="h-8 w-28 text-xs"
                      value={h.open_time}
                      onChange={(e) => {
                        const next = [...hours];
                        next[idx] = { ...h, open_time: e.target.value };
                        setHours(next);
                      }}
                    />
                    <span className="text-[#69766B]">–</span>
                    <Input
                      type="time"
                      disabled={!canManageAll}
                      className="h-8 w-28 text-xs"
                      value={h.close_time}
                      onChange={(e) => {
                        const next = [...hours];
                        next[idx] = { ...h, close_time: e.target.value };
                        setHours(next);
                      }}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-[#69766B]">Closed</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Individual Staff Hours */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Staff Weekly Schedule</CardTitle>
              <CardDescription>Customize availability per team member</CardDescription>
            </div>
            {selectedStaffId && (
              <Button size="sm" variant="forest" onClick={saveStaffHours} disabled={saving}>
                <Save className="h-3.5 w-3.5" /> Save Staff Hours
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {staff.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#69766B]">
                Add staff members to configure individual schedules.
              </p>
            ) : (
              <>
                <Select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.job_title})
                    </option>
                  ))}
                </Select>
                <div className="space-y-2">
                  {activeStaffHours.map((r, idx) => (
                    <div
                      key={r.day_of_week}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] px-3.5 py-2"
                    >
                      <label className="flex w-28 items-center gap-2 text-xs font-semibold text-[#17251B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={r.is_available}
                          onChange={(e) => {
                            const updated = [...activeStaffHours];
                            updated[idx] = { ...r, is_available: e.target.checked };
                            setStaffAvailMap((prev) => ({
                              ...prev,
                              [selectedStaffId]: updated,
                            }));
                          }}
                          className="h-4 w-4 accent-[#245C35]"
                        />
                        {DAY_NAMES[r.day_of_week]}
                      </label>
                      {r.is_available ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="time"
                            className="h-8 w-28 text-xs"
                            value={r.start_time}
                            onChange={(e) => {
                              const updated = [...activeStaffHours];
                              updated[idx] = { ...r, start_time: e.target.value };
                              setStaffAvailMap((prev) => ({
                                ...prev,
                                [selectedStaffId]: updated,
                              }));
                            }}
                          />
                          <span className="text-xs text-[#69766B]">–</span>
                          <Input
                            type="time"
                            className="h-8 w-28 text-xs"
                            value={r.end_time}
                            onChange={(e) => {
                              const updated = [...activeStaffHours];
                              updated[idx] = { ...r, end_time: e.target.value };
                              setStaffAvailMap((prev) => ({
                                ...prev,
                                [selectedStaffId]: updated,
                              }));
                            }}
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-[#69766B]">Off</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Blocked Dates / Holidays / Time Off */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-[#245C35]" /> Blocked Times &amp; Holidays
          </CardTitle>
          <CardDescription>
            Block business-wide closures or individual staff time off. Blocked intervals are automatically excluded from public booking slots.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            onSubmit={addBlockedTime}
            className="grid gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 md:grid-cols-5"
          >
            <div>
              <Label>Title *</Label>
              <Input
                placeholder="Holiday, Lunch, PTO..."
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Applies To</Label>
              <Select
                value={blockStaffId}
                onChange={(e) => setBlockStaffId(e.target.value)}
              >
                <option value="">Entire Business</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Start *</Label>
              <Input
                type="datetime-local"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
              />
            </div>
            <div>
              <Label>End *</Label>
              <Input
                type="datetime-local"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={saving}>
                <Plus className="h-4 w-4" /> Block Time
              </Button>
            </div>
          </form>

          {blocked.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#69766B]">
              No blocked periods scheduled.
            </p>
          ) : (
            <div className="divide-y divide-[#E3E9E1] rounded-[10px] border border-[#E3E9E1]">
              {blocked.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#17251B]">{b.title}</p>
                    <p className="text-xs text-[#69766B]">
                      {b.staff?.full_name || "Entire Business"} ·{" "}
                      {new Date(b.start_at).toLocaleString()} →{" "}
                      {new Date(b.end_at).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 hover:bg-rose-50"
                    onClick={() => removeBlockedTime(b.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
