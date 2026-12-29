"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Calendar,
  CalendarCheck2,
  Users,
  Briefcase,
  UserCog,
  Clock,
  Receipt,
  BarChart3,
  FileSpreadsheet,
  Globe,
  Plug,
  Bell,
  Settings,
  HelpCircle,
  LifeBuoy,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Search,
  LogOut,
  ExternalLink,
  ShieldCheck,
  ChevronsUpDown,
  Bot,
  MessageSquare,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ActiveBusinessContext } from "@/lib/tenant";
import { BooqLogo } from "@/components/brand/booq-logo";
import { RollingText } from "@/components/motion/motion-primitives";
import { cn } from "@/lib/utils";

interface AppShellProps {
  ctx: ActiveBusinessContext;
  notifications: Array<{
    id: string;
    subject: string;
    body: string;
    status: string;
    created_at: string;
    event_type: string;
  }>;
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    label: "MAIN",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/calendar", label: "Calendar", icon: Calendar },
      { href: "/dashboard/bookings", label: "Bookings", icon: CalendarCheck2 },
      { href: "/dashboard/customers", label: "Customers", icon: Users },
      { href: "/dashboard/services", label: "Services", icon: Briefcase },
      { href: "/dashboard/staff", label: "Staff", icon: UserCog },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      { href: "/dashboard/availability", label: "Availability", icon: Clock },
      { href: "/dashboard/transactions", label: "Transactions", icon: Receipt },
      { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/dashboard/reports", label: "Reports", icon: FileSpreadsheet },
    ],
  },
  {
    label: "CONFIGURATION",
    items: [
      { href: "/dashboard/booking-page", label: "Booking Page", icon: Globe },
      { href: "/dashboard/ai-receptionist", label: "AI Receptionist", icon: Bot },
      { href: "/dashboard/inbox", label: "Inbox", icon: MessageSquare },
      { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
      { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
  {
    label: "SUPPORT",
    items: [
      { href: "/dashboard/help", label: "Help Center", icon: HelpCircle },
      { href: "/dashboard/support", label: "Contact Support", icon: LifeBuoy },
    ],
  },
];

export function AppShell({ ctx, notifications, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const unreadCount = notifications.filter((n) => n.status !== "read").length;

  async function handleSwitchBusiness(businessId: string) {
    const res = await fetch("/api/workspace/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId }),
    });
    if (res.ok) {
      toast.success("Switched workspace");
      router.refresh();
    } else {
      toast.error("Unable to switch workspace");
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("Signed out");
    router.push("/auth/sign-in");
    router.refresh();
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/dashboard/bookings?q=${encodeURIComponent(searchQuery.trim())}`);
  }

  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#245C35] text-white">
      {/* Top Brand Bar */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link href="/dashboard" className="flex items-center gap-2 overflow-hidden">
          {collapsed ? (
            <div className="rounded-lg bg-white/95 p-1">
              <BooqLogo variant="mascot" size="sm" />
            </div>
          ) : (
            <BooqLogo variant="compact" tone="light" size="sm" />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:inline-flex cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Business Identity & Switcher */}
      {!collapsed && (
        <div className="border-b border-white/10 p-3.5">
          <div className="rounded-[10px] bg-white/10 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {ctx.activeBusiness.name}
                </p>
                <p className="truncate text-[11px] text-[#A9D48F] capitalize">
                  {ctx.role} · {ctx.plan?.name || "Starter"}
                </p>
              </div>
              {ctx.memberships.length > 1 && (
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-white/70" />
              )}
            </div>

            {ctx.memberships.length > 1 && (
              <select
                aria-label="Switch business workspace"
                value={ctx.activeBusiness.id}
                onChange={(e) => handleSwitchBusiness(e.target.value)}
                className="mt-2 w-full rounded-md bg-[#1B4628] px-2 py-1 text-xs text-white focus:outline-none"
              >
                {ctx.memberships.map((m) => (
                  <option key={m.business_id} value={m.business_id}>
                    {m.business.name}
                  </option>
                ))}
              </select>
            )}

            <a
              href={`/book/${ctx.activeBusiness.slug}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex items-center justify-between rounded-md bg-[#78B957] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#68A847]"
            >
              <span>View Booking Page</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="booq-no-scrollbar flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-bold tracking-wider text-white/50">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-[9px] px-2.5 py-2 text-sm font-medium transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                        isActive
                          ? "bg-white/15 text-white shadow-xs"
                          : "text-white/80 hover:bg-white/10 hover:text-white",
                        collapsed && "justify-center px-2"
                      )}
                    >
                      <span
                        className={cn(
                          "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#A9D48F] transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          isActive ? "opacity-100 scale-y-100" : "opacity-0 scale-y-50"
                        )}
                      />
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-105",
                          isActive ? "text-[#A9D48F]" : "text-white/75"
                        )}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {ctx.profile.is_platform_admin && (
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-bold tracking-wider text-[#A9D48F]">
                PLATFORM
              </p>
            )}
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-[9px] bg-white/10 px-2.5 py-2 text-sm font-medium text-[#A9D48F] hover:bg-white/15"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Platform Admin</span>}
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom User Bar */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleSignOut}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer",
            collapsed && "justify-center"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9F6]">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-30 hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block",
          collapsed ? "w-[74px]" : "w-[252px]"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#17251B]/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-[264px] max-w-[85vw]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div
        className={cn(
          "flex flex-1 min-w-0 flex-col transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          collapsed ? "lg:pl-[74px]" : "lg:pl-[252px]"
        )}
      >
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-4 border-b border-[#E3E9E1] bg-white px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="shrink-0 rounded-lg p-2 text-[#17251B] hover:bg-[#F0F4EE] lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <RollingText
                as="p"
                tier="small"
                text={`Welcome back, ${ctx.profile.full_name.split(" ")[0] || "there"}`}
                className="truncate font-heading text-sm font-bold text-[#17251B] sm:text-base"
              />
              <p className="hidden truncate text-xs text-[#69766B] sm:block">
                {ctx.activeBusiness.name} · {todayFormatted}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <form onSubmit={handleGlobalSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#69766B]" />
              <input
                type="search"
                placeholder="Search bookings, customers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-60 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] pl-9 pr-3 text-xs text-[#17251B] placeholder:text-[#69766B] focus:border-[#78B957] focus:bg-white focus:outline-none"
              />
            </form>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative flex h-9 w-9 items-center justify-center rounded-[9px] border border-[#E3E9E1] bg-white text-[#17251B] hover:bg-[#F7F9F6] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#78B957] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="booq-dropdown-in absolute -right-10 sm:right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-[12px] border border-[#E3E9E1] bg-white p-3 shadow-lg z-40">
                  <div className="mb-2 flex items-center justify-between border-b border-[#E3E9E1] pb-2">
                    <span className="font-heading text-xs font-bold text-[#17251B]">
                      Notifications
                    </span>
                    <Link
                      href="/dashboard/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-[#245C35] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#69766B]">
                      No notifications yet.
                    </p>
                  ) : (
                    <ul className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-lg bg-[#F7F9F6] p-2.5 text-xs"
                        >
                          <p className="font-semibold text-[#17251B]">{n.subject}</p>
                          <p className="mt-0.5 text-[#69766B] line-clamp-2">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Profile Pill */}
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-2.5 py-1.5 hover:bg-[#EAF2E6] transition-colors"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#245C35] text-xs font-bold text-white">
                {(ctx.profile.full_name || ctx.user.email)[0]?.toUpperCase()}
              </div>
              <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[#17251B] sm:inline">
                {ctx.profile.full_name || ctx.user.email}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 min-w-0 px-3.5 py-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
