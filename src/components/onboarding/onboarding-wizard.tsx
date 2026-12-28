"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  Clock,
  Briefcase,
  SlidersHorizontal,
  Globe,
  Check,
  Plus,
  Trash2,
  Copy,
  ExternalLink,
  Loader2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { RollingText } from "@/components/motion/motion-primitives";
import {
  BUSINESS_CATEGORIES,
  COMMON_TIMEZONES,
  DAY_NAMES,
  formatCurrency,
  slugify,
} from "@/lib/utils";

interface OnboardingWizardProps {
  userEmail: string;
  initialBusiness: any | null;
  initialHours: any[];
  initialSettings: any | null;
  initialServices: any[];
}

const STEPS = [
  { id: 1, label: "Business Info", icon: Building2 },
  { id: 2, label: "Operations", icon: Clock },
  { id: 3, label: "Services", icon: Briefcase },
  { id: 4, label: "Preferences", icon: SlidersHorizontal },
  { id: 5, label: "Publish", icon: Globe },
];

export function OnboardingWizard({
  userEmail,
  initialBusiness,
  initialHours,
  initialSettings,
  initialServices,
}: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<number>(
    initialBusiness ? Math.min(5, Math.max(1, initialBusiness.onboarding_step || 2)) : 1
  );
  const [saving, setSaving] = useState(false);

  // Business state
  const [businessId, setBusinessId] = useState<string | null>(initialBusiness?.id || null);
  const [name, setName] = useState(initialBusiness?.name || "");
  const [slug, setSlug] = useState(initialBusiness?.slug || "");
  const [category, setCategory] = useState(initialBusiness?.category || BUSINESS_CATEGORIES[0]);
  const [description, setDescription] = useState(initialBusiness?.description || "");
  const [email, setEmail] = useState(initialBusiness?.email || userEmail);
  const [phone, setPhone] = useState(initialBusiness?.phone || "");
  const [address, setAddress] = useState(initialBusiness?.address || "");
  const [country, setCountry] = useState(initialBusiness?.country || "United States");
  const [timezone, setTimezone] = useState(
    initialBusiness?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  );
  const [currency, setCurrency] = useState(initialBusiness?.currency || "USD");

  // Step 2: Operating hours & rules
  const [hours, setHours] = useState(
    initialHours.length === 7
      ? initialHours.map((h) => ({
          day_of_week: h.day_of_week,
          is_open: h.is_open,
          open_time: String(h.open_time).slice(0, 5),
          close_time: String(h.close_time).slice(0, 5),
        }))
      : DAY_NAMES.map((_, i) => ({
          day_of_week: i,
          is_open: i !== 0,
          open_time: i === 6 ? "10:00" : "09:00",
          close_time: i === 6 ? "15:00" : "17:00",
        }))
  );
  const [defaultBuffer, setDefaultBuffer] = useState<number>(
    initialSettings?.default_buffer_minutes ?? 10
  );
  const [slotInterval, setSlotInterval] = useState<number>(
    initialSettings?.default_slot_interval_minutes ?? 30
  );
  const [cancellationPolicy, setCancellationPolicy] = useState(
    initialSettings?.cancellation_policy ||
      "Cancellations and rescheduling are accepted up to 24 hours before the appointment."
  );

  // Step 3: Services
  const [services, setServices] = useState<any[]>(initialServices);
  const [svcName, setSvcName] = useState("");
  const [svcDesc, setSvcDesc] = useState("");
  const [svcDuration, setSvcDuration] = useState(60);
  const [svcPrice, setSvcPrice] = useState("50");
  const [svcType, setSvcType] = useState("in_person");

  // Step 4: Booking Preferences
  const [allowStaffSelection, setAllowStaffSelection] = useState<boolean>(
    initialSettings?.allow_staff_selection ?? true
  );
  const [requireApproval, setRequireApproval] = useState<boolean>(
    initialSettings?.require_booking_approval ?? false
  );
  const [allowReschedule, setAllowReschedule] = useState<boolean>(
    initialSettings?.allow_customer_reschedule ?? true
  );
  const [allowCancel, setAllowCancel] = useState<boolean>(
    initialSettings?.allow_customer_cancel ?? true
  );
  const [minAdvanceHours, setMinAdvanceHours] = useState<number>(
    initialSettings?.min_advance_hours ?? 2
  );
  const [maxAdvanceDays, setMaxAdvanceDays] = useState<number>(
    initialSettings?.max_advance_days ?? 60
  );

  const bookingUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/book/${slug}`
      : `https://booq.com/book/${slug}`;

  async function saveStep1() {
    if (!name.trim()) {
      toast.error("Please enter your business name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const targetSlug = slugify(slug || name);
      if (!businessId) {
        const { data: newId, error } = await supabase.rpc("bootstrap_business", {
          p_name: name.trim(),
          p_slug: targetSlug,
          p_category: category,
          p_timezone: timezone,
          p_currency: currency,
          p_country: country,
          p_email: email.trim(),
          p_phone: phone.trim(),
          p_address: address.trim(),
          p_description: description.trim(),
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        setBusinessId(newId);
        // Fetch generated slug
        const { data: biz } = await supabase
          .from("businesses")
          .select("slug")
          .eq("id", newId)
          .single();
        if (biz?.slug) setSlug(biz.slug);
        await fetch("/api/workspace/switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId: newId }),
        });
      } else {
        const { error } = await supabase
          .from("businesses")
          .update({
            name: name.trim(),
            slug: targetSlug,
            category,
            description: description.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            country,
            timezone,
            currency,
            onboarding_step: 2,
          })
          .eq("id", businessId);
        if (error) {
          toast.error(error.message);
          return;
        }
        setSlug(targetSlug);
      }
      toast.success("Business details saved");
      setStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function saveStep2() {
    if (!businessId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: hrsErr } = await supabase.from("business_hours").upsert(
        hours.map((h) => ({
          business_id: businessId,
          day_of_week: h.day_of_week,
          is_open: h.is_open,
          open_time: h.open_time,
          close_time: h.close_time,
        })),
        { onConflict: "business_id,day_of_week" }
      );
      if (hrsErr) {
        toast.error(hrsErr.message);
        return;
      }

      const { error: setErr } = await supabase
        .from("business_settings")
        .update({
          default_buffer_minutes: Number(defaultBuffer) || 0,
          default_slot_interval_minutes: Number(slotInterval) || 30,
          cancellation_policy: cancellationPolicy.trim(),
        })
        .eq("business_id", businessId);
      if (setErr) {
        toast.error(setErr.message);
        return;
      }

      await supabase
        .from("businesses")
        .update({ onboarding_step: 3 })
        .eq("id", businessId);

      toast.success("Operating hours saved");
      setStep(3);
    } finally {
      setSaving(false);
    }
  }

  async function addQuickService(e: React.FormEvent) {
    e.preventDefault();
    if (!businessId || !svcName.trim()) {
      toast.error("Please enter a service name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const priceCents = Math.round(Math.max(0, parseFloat(svcPrice || "0")) * 100);
      const { data, error } = await supabase
        .from("services")
        .insert({
          business_id: businessId,
          name: svcName.trim(),
          description: svcDesc.trim(),
          duration_minutes: Number(svcDuration) || 60,
          price_cents: priceCents,
          currency,
          service_type: svcType,
          is_active: true,
        })
        .select("*")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setServices((prev) => [...prev, data]);
      setSvcName("");
      setSvcDesc("");
      toast.success(`Added "${data.name}"`);
    } finally {
      setSaving(false);
    }
  }

  async function removeService(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setServices((prev) => prev.filter((s) => s.id !== id));
  }

  async function saveStep4() {
    if (!businessId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("business_settings")
        .update({
          allow_staff_selection: allowStaffSelection,
          require_booking_approval: requireApproval,
          allow_customer_reschedule: allowReschedule,
          allow_customer_cancel: allowCancel,
          min_advance_hours: Number(minAdvanceHours) || 0,
          max_advance_days: Number(maxAdvanceDays) || 60,
        })
        .eq("business_id", businessId);
      if (error) {
        toast.error(error.message);
        return;
      }
      await supabase
        .from("businesses")
        .update({ onboarding_step: 5 })
        .eq("id", businessId);
      toast.success("Booking preferences saved");
      setStep(5);
    } finally {
      setSaving(false);
    }
  }

  async function publishAndFinish(publishNow: boolean) {
    if (!businessId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("businesses")
        .update({
          is_published: publishNow,
          onboarding_completed: true,
          onboarding_step: 5,
        })
        .eq("id", businessId);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(
        publishNow
          ? "Your booking page is live! Welcome to booq."
          : "Workspace ready! You can publish anytime."
      );
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9F6] py-10 px-4">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <BooqLogo variant="compact" size="md" />
          <div className="mt-4">
            <RollingText
              as="h1"
              tier="heading"
              text="Set up your business workspace"
              className="font-heading text-2xl font-extrabold text-[#17251B]"
            />
          </div>
          <p className="mt-1 text-sm text-[#69766B]">
            Your progress saves automatically at every step.
          </p>
        </div>

        {/* Stepper */}
        <div className="mb-8 grid grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            const done = step > s.id;
            return (
              <div
                key={s.id}
                className={`flex flex-col items-center rounded-[10px] border p-2.5 text-center transition-colors ${
                  active
                    ? "border-[#78B957] bg-[#EAF2E6] text-[#245C35]"
                    : done
                    ? "border-[#A9D48F] bg-white text-[#245C35]"
                    : "border-[#E3E9E1] bg-white text-[#69766B]"
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    done
                      ? "bg-[#78B957] text-white"
                      : active
                      ? "bg-[#245C35] text-white"
                      : "bg-[#F0F4EE] text-[#69766B]"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                <span className="mt-1.5 text-[11px] font-semibold leading-tight">
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="booq-card p-6 sm:p-8">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#17251B]">
                  1. Business Information
                </h2>
                <p className="text-sm text-[#69766B]">
                  Tell customers who you are and where you operate.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label>Business Name *</Label>
                  <Input
                    placeholder="e.g. Verdant Wellness Clinic"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!businessId) setSlug(slugify(e.target.value));
                    }}
                  />
                </div>
                <div>
                  <Label>Public Booking URL Slug *</Label>
                  <div className="flex items-center">
                    <span className="inline-flex h-10 items-center rounded-l-[9px] border border-r-0 border-[#E3E9E1] bg-[#F0F4EE] px-3 text-xs text-[#69766B]">
                      /book/
                    </span>
                    <Input
                      className="rounded-l-none"
                      placeholder="verdant-wellness"
                      value={slug}
                      onChange={(e) => setSlug(slugify(e.target.value))}
                    />
                  </div>
                </div>
                <div>
                  <Label>Business Category</Label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Business Email</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Business Phone</Label>
                  <Input
                    placeholder="+1 (555) 234-5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Business Address</Label>
                  <Input
                    placeholder="123 Main Street, Suite 200"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Country</Label>
                  <Input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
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
                    <option value="CAD">CAD (C$)</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Short Description</Label>
                  <Textarea
                    placeholder="What makes your business special? Shown on your public booking page."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E3E9E1]">
                <Button onClick={saveStep1} disabled={saving} size="lg">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Continue to Operations <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#17251B]">
                  2. Business Operations & Hours
                </h2>
                <p className="text-sm text-[#69766B]">
                  Set your weekly schedule, buffer times, and cancellation policy.
                </p>
              </div>

              <div className="space-y-2">
                {hours.map((h, idx) => (
                  <div
                    key={h.day_of_week}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] px-4 py-2.5"
                  >
                    <label className="flex w-32 items-center gap-2.5 text-sm font-medium text-[#17251B] cursor-pointer">
                      <input
                        type="checkbox"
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
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          className="h-9 w-32"
                          value={h.open_time}
                          onChange={(e) => {
                            const next = [...hours];
                            next[idx] = { ...h, open_time: e.target.value };
                            setHours(next);
                          }}
                        />
                        <span className="text-xs text-[#69766B]">to</span>
                        <Input
                          type="time"
                          className="h-9 w-32"
                          value={h.close_time}
                          onChange={(e) => {
                            const next = [...hours];
                            next[idx] = { ...h, close_time: e.target.value };
                            setHours(next);
                          }}
                        />
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-[#69766B]">Closed</span>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Buffer Time Between Appointments (minutes)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={defaultBuffer}
                    onChange={(e) => setDefaultBuffer(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Time Slot Interval (minutes)</Label>
                  <Select
                    value={String(slotInterval)}
                    onChange={(e) => setSlotInterval(Number(e.target.value))}
                  >
                    <option value="15">Every 15 minutes</option>
                    <option value="30">Every 30 minutes</option>
                    <option value="45">Every 45 minutes</option>
                    <option value="60">Every 60 minutes</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Cancellation Policy</Label>
                  <Textarea
                    value={cancellationPolicy}
                    onChange={(e) => setCancellationPolicy(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-between pt-3 border-t border-[#E3E9E1]">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={saveStep2} disabled={saving} size="lg">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Continue to Services <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#17251B]">
                  3. Add Your First Services
                </h2>
                <p className="text-sm text-[#69766B]">
                  Add at least one service so customers can book right away. You can add more anytime.
                </p>
              </div>

              <form
                onSubmit={addQuickService}
                className="rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label>Service Name *</Label>
                    <Input
                      placeholder="e.g. Initial Consultation, Haircut & Styling, 1-on-1 Session"
                      value={svcName}
                      onChange={(e) => setSvcName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Duration (minutes)</Label>
                    <Select
                      value={String(svcDuration)}
                      onChange={(e) => setSvcDuration(Number(e.target.value))}
                    >
                      <option value="15">15 min</option>
                      <option value="30">30 min</option>
                      <option value="45">45 min</option>
                      <option value="60">60 min</option>
                      <option value="90">90 min</option>
                      <option value="120">120 min</option>
                    </Select>
                  </div>
                  <div>
                    <Label>Price ({currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={svcPrice}
                      onChange={(e) => setSvcPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Service Type</Label>
                    <Select value={svcType} onChange={(e) => setSvcType(e.target.value)}>
                      <option value="in_person">In-Person</option>
                      <option value="online">Online</option>
                      <option value="consultation">Consultation</option>
                      <option value="group">Group Session</option>
                      <option value="custom">Custom</option>
                    </Select>
                  </div>
                  <div>
                    <Label>Short Description</Label>
                    <Input
                      placeholder="Optional details"
                      value={svcDesc}
                      onChange={(e) => setSvcDesc(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" variant="forest" size="sm" disabled={saving}>
                  <Plus className="h-4 w-4" /> Add Service
                </Button>
              </form>

              {services.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#69766B]">
                    Added Services ({services.length})
                  </p>
                  {services.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-[10px] border border-[#E3E9E1] bg-white px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#17251B]">{s.name}</p>
                        <p className="text-xs text-[#69766B]">
                          {s.duration_minutes} min · {formatCurrency(s.price_cents, s.currency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeService(s.id)}
                        className="rounded-lg p-1.5 text-[#69766B] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-3 border-t border-[#E3E9E1]">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button
                  onClick={async () => {
                    if (businessId) {
                      const supabase = createClient();
                      await supabase
                        .from("businesses")
                        .update({ onboarding_step: 4 })
                        .eq("id", businessId);
                    }
                    setStep(4);
                  }}
                  size="lg"
                >
                  Continue to Preferences <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#17251B]">
                  4. Booking Preferences
                </h2>
                <p className="text-sm text-[#69766B]">
                  Control how customers schedule, reschedule, and cancel appointments.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: "Allow customers to choose a specific staff member",
                    desc: "When off, booq automatically assigns an available specialist.",
                    checked: allowStaffSelection,
                    set: setAllowStaffSelection,
                  },
                  {
                    label: "Require manual approval for new bookings",
                    desc: "New bookings arrive as Pending until confirmed by your team.",
                    checked: requireApproval,
                    set: setRequireApproval,
                  },
                  {
                    label: "Allow customers to reschedule online",
                    desc: "Customers receive a secure link to move eligible bookings.",
                    checked: allowReschedule,
                    set: setAllowReschedule,
                  },
                  {
                    label: "Allow customers to cancel online",
                    desc: "Customers can cancel eligible appointments from their confirmation link.",
                    checked: allowCancel,
                    set: setAllowCancel,
                  },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-start justify-between gap-4 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#17251B]">{item.label}</p>
                      <p className="text-xs text-[#69766B]">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#245C35]"
                    />
                  </label>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Minimum Advance Notice (hours)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={168}
                    value={minAdvanceHours}
                    onChange={(e) => setMinAdvanceHours(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Maximum Advance Window (days)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={maxAdvanceDays}
                    onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex justify-between pt-3 border-t border-[#E3E9E1]">
                <Button variant="outline" onClick={() => setStep(3)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={saveStep4} disabled={saving} size="lg">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Continue to Publish <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 5 */}
          {step === 5 && (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EAF2E6]">
                <BooqLogo variant="mascot" size="md" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-extrabold text-[#17251B]">
                  You&apos;re ready to go live!
                </h2>
                <p className="mt-1 text-sm text-[#69766B]">
                  Publish your booking page to start accepting real appointments immediately.
                </p>
              </div>

              <div className="mx-auto max-w-lg rounded-[12px] border border-[#A9D48F] bg-[#EAF2E6]/60 p-4 text-left">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#245C35]">
                  Your Public Booking Link
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-[9px] border border-[#E3E9E1] bg-white px-3 py-2">
                  <span className="truncate text-sm font-medium text-[#17251B]">
                    {bookingUrl}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(bookingUrl);
                        toast.success("Booking link copied!");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <a
                      href={`/book/${slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center rounded-lg px-2 text-[#245C35] hover:bg-[#F0F4EE]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#E3E9E1] pt-5 sm:flex-row">
                <Button variant="outline" onClick={() => setStep(4)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    onClick={() => publishAndFinish(false)}
                    disabled={saving}
                  >
                    Save as Draft &amp; Open Dashboard
                  </Button>
                  <Button
                    onClick={() => publishAndFinish(true)}
                    disabled={saving}
                    size="lg"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Publish Booking Page &amp; Launch
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
