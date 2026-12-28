import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const ACTIVE_BUSINESS_COOKIE = "booq_business_id";

export interface ActiveBusinessContext {
  user: { id: string; email: string };
  profile: {
    id: string;
    email: string;
    full_name: string;
    avatar_url: string | null;
    phone: string | null;
    is_platform_admin: boolean;
  };
  memberships: Array<{
    id: string;
    business_id: string;
    role_id: "owner" | "manager" | "staff";
    status: string;
    business: {
      id: string;
      name: string;
      slug: string;
      category: string;
      timezone: string;
      currency: string;
      logo_url: string | null;
      is_published: boolean;
      is_suspended: boolean;
      onboarding_step: number;
      onboarding_completed: boolean;
    };
  }>;
  activeBusiness: {
    id: string;
    name: string;
    slug: string;
    category: string;
    timezone: string;
    currency: string;
    logo_url: string | null;
    is_published: boolean;
    is_suspended: boolean;
    onboarding_step: number;
    onboarding_completed: boolean;
  };
  role: "owner" | "manager" | "staff";
  permissions: string[];
  plan: {
    slug: string;
    name: string;
    max_staff: number;
    max_services: number;
    max_locations: number;
    features: Record<string, boolean>;
  } | null;
}

export async function getAuthUserAndProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  let { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, avatar_url, phone, is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    const fullName =
      (user.user_metadata?.full_name as string) ||
      (user.email ? user.email.split("@")[0] : "User");
    const { data: created } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email || "",
        full_name: fullName,
        is_platform_admin: false,
      })
      .select("id, email, full_name, avatar_url, phone, is_platform_admin")
      .single();
    profile = created;
  }

  return {
    user: { id: user.id, email: user.email || "" },
    profile: profile || {
      id: user.id,
      email: user.email || "",
      full_name: user.email?.split("@")[0] || "User",
      avatar_url: null,
      phone: null,
      is_platform_admin: false,
    },
  };
}

export async function getActiveBusinessContext(options?: {
  allowIncompleteOnboarding?: boolean;
}): Promise<ActiveBusinessContext> {
  const auth = await getAuthUserAndProfile();
  if (!auth) {
    redirect("/auth/sign-in");
  }

  const supabase = await createClient();
  const { data: rawMemberships } = await supabase
    .from("business_members")
    .select(
      `
      id,
      business_id,
      role_id,
      status,
      business:businesses (
        id,
        name,
        slug,
        category,
        timezone,
        currency,
        logo_url,
        is_published,
        is_suspended,
        onboarding_step,
        onboarding_completed
      )
    `
    )
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  const memberships = (rawMemberships || [])
    .filter((m: any) => m.business)
    .map((m: any) => ({
      id: m.id as string,
      business_id: m.business_id as string,
      role_id: m.role_id as "owner" | "manager" | "staff",
      status: m.status as string,
      business: Array.isArray(m.business) ? m.business[0] : m.business,
    }));

  if (memberships.length === 0) {
    redirect("/onboarding");
  }

  const cookieStore = await cookies();
  const preferredId = cookieStore.get(ACTIVE_BUSINESS_COOKIE)?.value;
  const activeMembership =
    memberships.find((m) => m.business_id === preferredId) || memberships[0];

  if (
    !options?.allowIncompleteOnboarding &&
    !activeMembership.business.onboarding_completed &&
    activeMembership.role_id === "owner"
  ) {
    redirect("/onboarding");
  }

  const [{ data: rolePerms }, { data: sub }] = await Promise.all([
    supabase
      .from("role_permissions")
      .select("permission_code")
      .eq("role_id", activeMembership.role_id),
    supabase
      .from("subscriptions")
      .select(
        "status, plan:subscription_plans(slug, name, max_staff, max_services, max_locations, features)"
      )
      .eq("business_id", activeMembership.business_id)
      .maybeSingle(),
  ]);

  const rawPlan = sub?.plan
    ? Array.isArray(sub.plan)
      ? sub.plan[0]
      : sub.plan
    : null;

  return {
    user: auth.user,
    profile: auth.profile,
    memberships,
    activeBusiness: activeMembership.business,
    role: activeMembership.role_id,
    permissions: (rolePerms || []).map((p: any) => p.permission_code),
    plan: rawPlan
      ? {
          slug: rawPlan.slug,
          name: rawPlan.name,
          max_staff: rawPlan.max_staff,
          max_services: rawPlan.max_services,
          max_locations: rawPlan.max_locations,
          features: (rawPlan.features || {}) as Record<string, boolean>,
        }
      : null,
  };
}

export function hasPermission(
  ctx: Pick<ActiveBusinessContext, "permissions">,
  code: string
): boolean {
  return ctx.permissions.includes(code);
}
