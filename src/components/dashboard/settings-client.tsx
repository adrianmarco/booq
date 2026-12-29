"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save, Loader2, CheckCircle2, ExternalLink, CreditCard, Trash2, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge, Modal } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";
import { BUSINESS_CATEGORIES, COMMON_TIMEZONES, formatCurrency } from "@/lib/utils";

export function SettingsClient({
  profile,
  business,
  settings,
  currentPlan,
  plans,
  subscription,
  billingEvents = [],
  paddleReady = false,
  initialTab = "business",
  usage,
  canManageBusiness,
}: {
  profile: any;
  business: any;
  settings: any;
  currentPlan: any;
  plans: any[];
  subscription?: any;
  billingEvents?: any[];
  paddleReady?: boolean;
  initialTab?: "business" | "booking" | "account" | "subscription";
  usage: { services: number; staff: number };
  canManageBusiness: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"business" | "booking" | "account" | "subscription">(
    initialTab
  );
  const [saving, setSaving] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);

  function handleUpgrade(planSlug: string) {
    setCheckoutBusy(planSlug);
    router.push(`/checkout?plan=${encodeURIComponent(planSlug)}&cycle=${billingCycle}`);
  }

  async function handleOpenPortal() {
    setPortalBusy(true);
    try {
      const res = await fetch("/api/paddle/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: business.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast.error(data.error || "Unable to open billing portal");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } finally {
      setPortalBusy(false);
    }
  }

  // Business fields
  const [bizName, setBizName] = useState(business.name || "");
  const [category, setCategory] = useState(business.category || BUSINESS_CATEGORIES[0]);
  const [email, setEmail] = useState(business.email || "");
  const [phone, setPhone] = useState(business.phone || "");
  const [address, setAddress] = useState(business.address || "");
  const [timezone, setTimezone] = useState(business.timezone || "UTC");
  const [currency, setCurrency] = useState(business.currency || "USD");

  // Booking rules
  const [allowStaff, setAllowStaff] = useState<boolean>(
    settings?.allow_staff_selection ?? true
  );
  const [requireApproval, setRequireApproval] = useState<boolean>(
    settings?.require_booking_approval ?? false
  );
  const [allowReschedule, setAllowReschedule] = useState<boolean>(
    settings?.allow_customer_reschedule ?? true
  );
  const [allowCancel, setAllowCancel] = useState<boolean>(
    settings?.allow_customer_cancel ?? true
  );
  const [minAdvance, setMinAdvance] = useState<number>(
    settings?.min_advance_hours ?? 2
  );
  const [maxAdvance, setMaxAdvance] = useState<number>(
    settings?.max_advance_days ?? 60
  );
  const [bufferMin, setBufferMin] = useState<number>(
    settings?.default_buffer_minutes ?? 10
  );
  const [paymentMode, setPaymentMode] = useState(
    settings?.payment_mode || "in_person"
  );

  // Account fields
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [newPassword, setNewPassword] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim() !== "DELETE") {
      toast.error('Please type "DELETE" to confirm.');
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to delete account.");
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => {});
      toast.success("Your account has been permanently deleted.");
      window.location.href = "/";
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete account.");
    } finally {
      setDeletingAccount(false);
    }
  }

  async function saveBusiness() {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("businesses")
        .update({
          name: bizName.trim(),
          category,
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          timezone,
          currency,
        })
        .eq("id", business.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Business settings saved");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveBookingRules() {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("business_settings")
        .update({
          allow_staff_selection: allowStaff,
          require_booking_approval: requireApproval,
          allow_customer_reschedule: allowReschedule,
          allow_customer_cancel: allowCancel,
          min_advance_hours: Number(minAdvance) || 0,
          max_advance_days: Number(maxAdvance) || 60,
          default_buffer_minutes: Number(bufferMin) || 0,
          payment_mode: paymentMode,
        })
        .eq("business_id", business.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Booking rules updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveAccount() {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim() })
        .eq("id", profile.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      if (newPassword.trim()) {
        if (newPassword.length < 8) {
          toast.error("New password must be at least 8 characters.");
          return;
        }
        const { error: pwErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (pwErr) {
          toast.error(pwErr.message);
          return;
        }
        setNewPassword("");
      }
      toast.success("Account updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <RollingText
          as="h1"
          tier="heading"
          text="Settings"
          className="font-heading text-2xl font-extrabold text-[#17251B]"
        />
        <p className="text-sm text-[#69766B]">
          Manage your business profile, booking policies, personal account, and subscription tier.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E3E9E1] pb-3">
        {(
          [
            { id: "business", label: "Business" },
            { id: "booking", label: "Booking Rules" },
            { id: "account", label: "Account & Security" },
            { id: "subscription", label: "Subscription & Usage" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-[9px] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-[#245C35] text-white"
                : "bg-white border border-[#E3E9E1] text-[#69766B] hover:text-[#17251B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "business" && (
        <Card>
          <CardHeader>
            <CardTitle>Business Information</CardTitle>
            <CardDescription>Regional, contact, and identity preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Business Name</Label>
                <Input value={bizName} onChange={(e) => setBizName(e.target.value)} />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Email</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div>
                <Label>Time Zone</Label>
                <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {Array.from(new Set([timezone, ...COMMON_TIMEZONES])).map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Currency</Label>
                <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">USD ($)</option>
                  <option value="PHP">PHP (₱)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="SGD">SGD (S$)</option>
                  <option value="AUD">AUD (A$)</option>
                </Select>
              </div>
            </div>
            {canManageBusiness && (
              <Button onClick={saveBusiness} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Business Info
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "booking" && (
        <Card>
          <CardHeader>
            <CardTitle>Booking Rules &amp; Policies</CardTitle>
            <CardDescription>Enforced automatically on both server and booking page</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Allow staff selection", checked: allowStaff, set: setAllowStaff },
                { label: "Require booking approval", checked: requireApproval, set: setRequireApproval },
                { label: "Allow customer rescheduling", checked: allowReschedule, set: setAllowReschedule },
                { label: "Allow customer cancellation", checked: allowCancel, set: setAllowCancel },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5 text-sm font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.set(e.target.checked)}
                    className="h-4 w-4 accent-[#245C35]"
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <Label>Min Notice (hours)</Label>
                <Input
                  type="number"
                  min={0}
                  value={minAdvance}
                  onChange={(e) => setMinAdvance(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>Max Window (days)</Label>
                <Input
                  type="number"
                  min={1}
                  value={maxAdvance}
                  onChange={(e) => setMaxAdvance(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>Buffer (minutes)</Label>
                <Input
                  type="number"
                  min={0}
                  value={bufferMin}
                  onChange={(e) => setBufferMin(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>Payment Mode</Label>
                <Select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                >
                  <option value="in_person">Collected In-Person</option>
                  <option value="optional">Optional Online</option>
                  <option value="required">Required Before Booking</option>
                </Select>
              </div>
            </div>

            {canManageBusiness && (
              <Button onClick={saveBookingRules} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Booking Rules
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "account" && (
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle>Personal Profile &amp; Security</CardTitle>
              <CardDescription>{profile.email}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <div>
                <Label>Full Name</Label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <Label>Change Password (optional)</Label>
                <Input
                  type="password"
                  placeholder="Enter new password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button onClick={saveAccount} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Update Account
              </Button>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-4 w-4" />
                Danger Zone
              </CardTitle>
              <CardDescription>
                Permanently delete your booq account, profile, owned business workspaces, bookings,
                customers, services, and cancel any active subscriptions. This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="danger"
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </Button>
            </CardContent>
          </Card>

          <Modal
            open={deleteOpen}
            onClose={() => !deletingAccount && setDeleteOpen(false)}
            title="Permanently delete your account?"
            description="This action is irreversible and immediately removes all your data."
            maxWidth="sm"
          >
            <div className="space-y-4">
              <div className="rounded-[10px] border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-1.5">
                <p className="font-semibold">What will be permanently removed:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Your personal login credentials and profile ({profile.email})</li>
                  <li>All business workspaces you own, including bookings, customers, services, and staff</li>
                  <li>Your public booking pages, AI receptionist configs, and saved API keys</li>
                  <li>Any active Paddle subscription will be canceled immediately</li>
                </ul>
              </div>

              <div>
                <Label>
                  Type <span className="font-mono font-bold text-red-700">DELETE</span> to confirm
                </Label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                  disabled={deletingAccount}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deletingAccount}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  disabled={deleteConfirmText.trim() !== "DELETE" || deletingAccount}
                  onClick={handleDeleteAccount}
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" /> Permanently Delete Account
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      )}

      {tab === "subscription" && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>Current Usage — {currentPlan?.name || "Starter"} Plan</CardTitle>
                <CardDescription>
                  Billing powered by Paddle. Subscriptions activate automatically upon verified payment.
                </CardDescription>
              </div>
              {subscription?.paddle_customer_id && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenPortal}
                  disabled={portalBusy}
                >
                  {portalBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CreditCard className="h-3.5 w-3.5" />
                  )}
                  Manage Billing &amp; Invoices <ExternalLink className="h-3 w-3" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[10px] bg-[#F7F9F6] p-4">
                <p className="text-xs font-semibold text-[#69766B]">Services Used</p>
                <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B]">
                  {usage.services} / {currentPlan?.max_services ?? 15}
                </p>
              </div>
              <div className="rounded-[10px] bg-[#F7F9F6] p-4">
                <p className="text-xs font-semibold text-[#69766B]">Staff Profiles Used</p>
                <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B]">
                  {usage.staff} / {currentPlan?.max_staff ?? 2}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Monthly / Yearly Toggle */}
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-bold text-[#17251B]">
              Choose a Plan
            </h3>
            <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`rounded-[7px] px-3 py-1.5 font-semibold cursor-pointer ${
                  billingCycle === "monthly"
                    ? "bg-[#245C35] text-white"
                    : "text-[#69766B]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("yearly")}
                className={`rounded-[7px] px-3 py-1.5 font-semibold cursor-pointer ${
                  billingCycle === "yearly"
                    ? "bg-[#245C35] text-white"
                    : "text-[#69766B]"
                }`}
              >
                Yearly (Save ~17%)
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {plans.map((p) => {
              const isCurrent = p.slug === currentPlan?.slug;
              const priceCents =
                billingCycle === "yearly"
                  ? p.price_yearly_cents
                  : p.price_monthly_cents;
              const hasPriceId = Boolean(
                billingCycle === "yearly"
                  ? p.paddle_price_id_yearly
                  : p.paddle_price_id_monthly
              );
              return (
                <Card
                  key={p.id}
                  className={isCurrent ? "border-[#78B957] ring-1 ring-[#78B957]" : ""}
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading text-lg font-extrabold text-[#17251B]">
                        {p.name}
                      </h3>
                      {isCurrent && (
                        <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]">
                          Current
                        </Badge>
                      )}
                    </div>
                    <p className="font-heading text-3xl font-extrabold text-[#245C35]">
                      {priceCents === 0
                        ? "Free"
                        : formatCurrency(priceCents, p.currency)}
                      {priceCents > 0 && (
                        <span className="text-xs font-normal text-[#69766B]">
                          /{billingCycle === "yearly" ? "yr" : "mo"}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#69766B]">{p.description}</p>
                    <ul className="space-y-1.5 text-xs text-[#17251B]">
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#78B957]" /> Up to {p.max_staff} staff
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#78B957]" /> Up to {p.max_services} services
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#78B957]" /> {p.max_locations} location(s)
                      </li>
                    </ul>
                    <Button
                      variant={isCurrent ? "outline" : "primary"}
                      className="w-full"
                      disabled={isCurrent || priceCents === 0 || checkoutBusy === p.slug}
                      onClick={() => handleUpgrade(p.slug)}
                    >
                      {checkoutBusy === p.slug ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Opening Checkout...
                        </>
                      ) : isCurrent ? (
                        "Active Plan"
                      ) : priceCents === 0 ? (
                        "Included Free"
                      ) : !paddleReady || !hasPriceId ? (
                        "Upgrade via Paddle"
                      ) : (
                        `Upgrade to ${p.name}`
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {billingEvents.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Billing History</CardTitle>
                <CardDescription>Verified Paddle subscription events</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-[#E3E9E1]">
                {billingEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-[#17251B]">{ev.event_type}</p>
                      <p className="text-[#69766B]">
                        {new Date(ev.created_at).toLocaleString()}
                      </p>
                    </div>
                    {ev.amount_cents != null && (
                      <span className="font-bold text-[#245C35]">
                        {formatCurrency(ev.amount_cents, ev.currency || "USD")}
                      </span>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
