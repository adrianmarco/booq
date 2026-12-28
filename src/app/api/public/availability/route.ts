import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeAvailableSlots } from "@/lib/availability";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");
  const serviceId = searchParams.get("serviceId");
  const staffId = searchParams.get("staffId"); // optional or "any"
  const dateStr = searchParams.get("date"); // YYYY-MM-DD

  if (!slug || !serviceId || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json(
      { error: "slug, serviceId, and date (YYYY-MM-DD) are required" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("id, timezone, is_published, is_suspended")
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("is_suspended", false)
    .maybeSingle();

  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const [settingsRes, serviceRes, hoursRes, staffRes, staffSvcRes, staffAvailRes] =
    await Promise.all([
      supabase
        .from("business_settings")
        .select("*")
        .eq("business_id", business.id)
        .maybeSingle(),
      supabase
        .from("services")
        .select("id, duration_minutes, buffer_minutes")
        .eq("id", serviceId)
        .eq("business_id", business.id)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("business_hours")
        .select("*")
        .eq("business_id", business.id),
      supabase
        .from("staff_profiles")
        .select("id")
        .eq("business_id", business.id)
        .eq("is_active", true)
        .eq("accepts_bookings", true),
      supabase
        .from("staff_services")
        .select("staff_id")
        .eq("business_id", business.id)
        .eq("service_id", serviceId),
      supabase
        .from("staff_availability")
        .select("*")
        .eq("business_id", business.id),
    ]);

  if (!serviceRes.data) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  const allActiveStaffIds = (staffRes.data || []).map((s: any) => s.id as string);
  const serviceStaffIds = (staffSvcRes.data || []).map((s: any) => s.staff_id as string);
  let candidateStaffIds =
    serviceStaffIds.length > 0
      ? allActiveStaffIds.filter((id) => serviceStaffIds.includes(id))
      : allActiveStaffIds;

  if (staffId && staffId !== "any") {
    candidateStaffIds = candidateStaffIds.filter((id) => id === staffId);
  }

  // Fetch +/- 1 day UTC window around dateStr to safely cover any timezone offset
  const dayStart = new Date(`${dateStr}T00:00:00Z`);
  dayStart.setUTCDate(dayStart.getUTCDate() - 1);
  const dayEnd = new Date(`${dateStr}T23:59:59Z`);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

  const { data: busyIntervals } = await supabase.rpc("get_public_busy_intervals", {
    p_business_id: business.id,
    p_start_at: dayStart.toISOString(),
    p_end_at: dayEnd.toISOString(),
  });

  const settings = settingsRes.data;
  const service = serviceRes.data;
  const bufferMinutes =
    service.buffer_minutes > 0
      ? service.buffer_minutes
      : settings?.default_buffer_minutes ?? 0;

  const slots = computeAvailableSlots({
    dateStr,
    timezone: business.timezone || "UTC",
    durationMinutes: service.duration_minutes,
    bufferMinutes,
    slotIntervalMinutes: settings?.default_slot_interval_minutes ?? 30,
    minAdvanceHours: settings?.min_advance_hours ?? 2,
    maxAdvanceDays: settings?.max_advance_days ?? 60,
    businessHours: hoursRes.data || [],
    staffIds: candidateStaffIds,
    staffAvailability: staffAvailRes.data || [],
    busyIntervals: busyIntervals || [],
  });

  return NextResponse.json({
    timezone: business.timezone,
    date: dateStr,
    slots,
  });
}
