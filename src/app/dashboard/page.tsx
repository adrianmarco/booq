import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { DashboardOverviewClient } from "@/components/dashboard/overview-client";
import type { ChecklistItem } from "@/components/dashboard/onboarding-checklist";

export default async function DashboardOverviewPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [
    bookingsRes,
    historyRes,
    servicesRes,
    staffRes,
    bizFullRes,
    hoursRes,
    secretsRes,
    integrationsRes,
    websiteRes,
    checklistStateRes,
    authUserRes,
  ] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        `
        id, reference, start_at, end_at, status, payment_status,
        total_price_cents, amount_paid_cents, currency, created_at,
        customer:customers(id, full_name, email),
        service:services(id, name),
        staff:staff_profiles(id, full_name)
      `
      )
      .eq("business_id", bid)
      .order("start_at", { ascending: false })
      .limit(500),
    supabase
      .from("booking_status_history")
      .select(
        `
        id, from_status, to_status, note, created_at,
        booking:bookings(reference, customer:customers(full_name))
      `
      )
      .eq("business_id", bid)
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("services")
      .select("id")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_profiles")
      .select("id")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("businesses")
      .select("name, description, address, phone, email, logo_url, is_published")
      .eq("id", bid)
      .single(),
    supabase
      .from("business_hours")
      .select("id, is_open")
      .eq("business_id", bid)
      .eq("is_open", true),
    supabase
      .from("workspace_secrets")
      .select("provider, is_valid")
      .eq("business_id", bid)
      .eq("is_valid", true),
    supabase
      .from("integrations")
      .select("provider, status")
      .eq("business_id", bid),
    supabase
      .from("website_configs")
      .select("is_ai_generated, is_published")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("onboarding_checklist_state")
      .select("*")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase.auth.getUser(),
  ]);

  const bookings = (bookingsRes.data || []).map((b: any) => ({
    ...b,
    customer: Array.isArray(b.customer) ? b.customer[0] : b.customer,
    service: Array.isArray(b.service) ? b.service[0] : b.service,
    staff: Array.isArray(b.staff) ? b.staff[0] : b.staff,
  }));

  const activity = (historyRes.data || []).map((h: any) => {
    const b = Array.isArray(h.booking) ? h.booking[0] : h.booking;
    const c = b?.customer
      ? Array.isArray(b.customer)
        ? b.customer[0]
        : b.customer
      : null;
    return {
      id: h.id,
      from_status: h.from_status,
      to_status: h.to_status,
      note: h.note,
      created_at: h.created_at,
      reference: b?.reference || "",
      customer_name: c?.full_name || "Customer",
    };
  });

  const authProviders = (authUserRes.data.user?.app_metadata?.providers ||
    []) as string[];
  const secrets = secretsRes.data || [];
  const integrations = integrationsRes.data || [];
  const bizFull = bizFullRes.data;
  const serviceCount = servicesRes.data?.length || 0;
  const staffCount = staffRes.data?.length || 0;
  const openDaysCount = hoursRes.data?.length || 0;

  const hasGoogle =
    authProviders.includes("google") ||
    integrations.some(
      (i: any) =>
        (i.provider === "google_calendar" || i.provider === "gmail") &&
        i.status === "connected"
    );
  const hasGemini = secrets.some((s: any) => s.provider === "gemini");
  const hasPaymentGateway = integrations.some(
    (i: any) => i.provider === "stripe" && i.status === "connected"
  );
  const hasBusinessInfo = Boolean(
    bizFull?.name && (bizFull?.description || bizFull?.address || bizFull?.phone)
  );
  const hasPersonalized = Boolean(
    bizFull?.logo_url || checklistStateRes.data?.personalized_workspace || hasBusinessInfo
  );
  const hasWebsite = Boolean(
    websiteRes.data?.is_ai_generated || bizFull?.is_published
  );

  const checklistItems: ChecklistItem[] = [
    {
      id: "google",
      title: "Connect your Google account",
      description: "Sync Google Calendar availability and Gmail notifications",
      completed: hasGoogle,
      href: "/dashboard/integrations",
      actionLabel: "Connect",
    },
    {
      id: "gemini",
      title: "Connect your Gemini API key",
      description: "Unlock AI website building and your 24/7 AI receptionist",
      completed: hasGemini,
      href: "/dashboard/ai-receptionist",
      actionLabel: "Connect AI",
    },
    {
      id: "personalize",
      title: "Personalize your workspace",
      description: "Set brand colors, timezone, and workspace preferences",
      completed: hasPersonalized,
      href: "/dashboard/settings",
      actionLabel: "Personalize",
    },
    {
      id: "business_info",
      title: "Add your business information",
      description: "Add description, contact info, and location",
      completed: hasBusinessInfo,
      href: "/dashboard/settings",
      actionLabel: "Edit Info",
    },
    {
      id: "services",
      title: "Add your services",
      description: "Create at least one active bookable service",
      completed: serviceCount > 0,
      href: "/dashboard/services",
      actionLabel: "Add Service",
    },
    {
      id: "availability",
      title: "Configure business availability",
      description: "Set weekly operating hours and breaks",
      completed: openDaysCount > 0,
      href: "/dashboard/availability",
      actionLabel: "Set Hours",
    },
    {
      id: "website",
      title: "Create your website and booking page",
      description: "Generate with Gemini AI or customize your booking page",
      completed: hasWebsite,
      href: "/onboarding",
      actionLabel: "Build Site",
    },
    {
      id: "payments",
      title: "Connect a payment gateway",
      description: "Configure online or in-person payment collection",
      completed: hasPaymentGateway,
      optional: true,
      href: "/dashboard/integrations",
      actionLabel: "Setup",
    },
    {
      id: "staff",
      title: "Add your staff members",
      description: "Invite team members and assign services",
      completed: staffCount > 1,
      optional: true,
      href: "/dashboard/staff",
      actionLabel: "Add Staff",
    },
    {
      id: "test_booking",
      title: "Test your booking experience",
      description: "Create or receive your first appointment",
      completed: bookings.length > 0,
      href: `/book/${ctx.activeBusiness.slug}`,
      actionLabel: "Test Page",
      external: true,
    },
    {
      id: "publish",
      title: "Publish your booking page",
      description: "Make your public booking URL live for customers",
      completed: Boolean(bizFull?.is_published),
      href: "/dashboard/booking-page",
      actionLabel: "Publish",
    },
  ];

  return (
    <DashboardOverviewClient
      business={ctx.activeBusiness}
      bookings={bookings}
      activity={activity}
      activeServiceCount={serviceCount}
      activeStaffCount={staffCount}
      checklistItems={checklistItems}
      checklistDismissed={Boolean(checklistStateRes.data?.is_dismissed)}
      checklistCollapsed={Boolean(checklistStateRes.data?.is_collapsed)}
    />
  );
}
