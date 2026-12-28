import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { ServicesClient } from "@/components/dashboard/services-client";

export default async function ServicesPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [servicesRes, categoriesRes, staffRes, staffSvcRes] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("business_id", bid)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("service_categories")
      .select("*")
      .eq("business_id", bid)
      .order("sort_order", { ascending: true }),
    supabase
      .from("staff_profiles")
      .select("id, full_name, job_title")
      .eq("business_id", bid)
      .eq("is_active", true),
    supabase
      .from("staff_services")
      .select("staff_id, service_id")
      .eq("business_id", bid),
  ]);

  return (
    <ServicesClient
      business={ctx.activeBusiness}
      canManage={ctx.permissions.includes("services.manage")}
      maxServices={ctx.plan?.max_services ?? 50}
      initialServices={servicesRes.data || []}
      initialCategories={categoriesRes.data || []}
      staff={staffRes.data || []}
      staffServices={staffSvcRes.data || []}
    />
  );
}
