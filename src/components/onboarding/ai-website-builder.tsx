"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sparkles,
  Monitor,
  Smartphone,
  RefreshCw,
  Wand2,
  Globe,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Loader2,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { ImageUploadField } from "@/components/ui/image-upload";
import {
  BUSINESS_CATEGORIES,
  COMMON_TIMEZONES,
  DAY_NAMES,
  durationToMinutes,
  formatCurrency,
  formatServiceDuration,
  slugify,
  type DurationUnit,
} from "@/lib/utils";

interface AiWebsiteBuilderProps {
  userEmail: string;
  initialBusiness: any | null;
  initialServices: any[];
  initialHours: any[];
  initialWebsite: any | null;
  onBackToChoice: () => void;
}

export function AiWebsiteBuilder({
  userEmail,
  initialBusiness,
  initialServices,
  initialHours,
  initialWebsite,
  onBackToChoice,
}: AiWebsiteBuilderProps) {
  const router = useRouter();
  const [step, setStep] = useState<number>(initialWebsite ? 5 : 1);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Business Identity
  const [businessId, setBusinessId] = useState<string | null>(initialBusiness?.id || null);
  const [name, setName] = useState(initialBusiness?.name || "");
  const [slug, setSlug] = useState(initialBusiness?.slug || "");
  const [category, setCategory] = useState(initialBusiness?.category || BUSINESS_CATEGORIES[0]);
  const [description, setDescription] = useState(initialBusiness?.description || "");
  const [address, setAddress] = useState(initialBusiness?.address || "");
  const [email, setEmail] = useState(initialBusiness?.email || userEmail);
  const [phone, setPhone] = useState(initialBusiness?.phone || "");
  const [timezone, setTimezone] = useState(
    initialBusiness?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  );
  const [currency, setCurrency] = useState(initialBusiness?.currency || "USD");
  const [primaryColor, setPrimaryColor] = useState(initialBusiness?.brand_primary_color || "#78B957");
  const [accentColor, setAccentColor] = useState(initialBusiness?.brand_accent_color || "#245C35");
  const [logoUrl, setLogoUrl] = useState(initialBusiness?.logo_url || "");
  const [faviconUrl, setFaviconUrl] = useState(initialBusiness?.favicon_url || "");
  const [coverUrl, setCoverUrl] = useState(initialBusiness?.cover_url || "");

  // Services
  const [services, setServices] = useState<any[]>(initialServices);
  const [svcName, setSvcName] = useState("");
  const [svcDesc, setSvcDesc] = useState("");
  const [svcDuration, setSvcDuration] = useState(60);
  const [svcDurationUnit, setSvcDurationUnit] = useState<DurationUnit>("minutes");
  const [svcPrice, setSvcPrice] = useState("50");
  const [svcImageUrl, setSvcImageUrl] = useState("");

  // Optional Testimonials
  const [testimonials, setTestimonials] = useState<
    Array<{ author: string; role: string; quote: string; photo_url: string }>
  >(Array.isArray(initialWebsite?.testimonials) ? initialWebsite.testimonials : []);

  // Hours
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

  // Website Preferences
  const [stylePreset, setStylePreset] = useState(initialWebsite?.style_preset || "modern_clean");
  const [heroHint, setHeroHint] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  // Generated Website Preview & AI Editing
  const [website, setWebsite] = useState<any | null>(initialWebsite);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [aiInstruction, setAiInstruction] = useState("");
  const [editingAi, setEditingAi] = useState(false);

  async function saveIdentity() {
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
        // Save uploaded logo, favicon, cover & brand colors right after bootstrap
        await supabase
          .from("businesses")
          .update({
            logo_url: logoUrl || null,
            favicon_url: faviconUrl || null,
            cover_url: coverUrl || null,
            brand_primary_color: primaryColor,
            brand_accent_color: accentColor,
          })
          .eq("id", newId);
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
            address: address.trim(),
            email: email.trim(),
            phone: phone.trim(),
            timezone,
            currency,
            logo_url: logoUrl || null,
            favicon_url: faviconUrl || null,
            cover_url: coverUrl || null,
            brand_primary_color: primaryColor,
            brand_accent_color: accentColor,
          })
          .eq("id", businessId);
        if (error) {
          toast.error(error.message);
          return;
        }
        setSlug(targetSlug);
      }
      setStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function addService(e: React.FormEvent) {
    e.preventDefault();
    if (!businessId || !svcName.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("services")
        .insert({
          business_id: businessId,
          name: svcName.trim(),
          description: svcDesc.trim(),
          duration_minutes: durationToMinutes(svcDuration, svcDurationUnit),
          duration_unit: svcDurationUnit,
          duration_value: svcDurationUnit === "tbd" ? 0 : Math.max(1, Number(svcDuration) || 1),
          price_cents: Math.round(Math.max(0, parseFloat(svcPrice || "0")) * 100),
          currency,
          image_url: svcImageUrl || null,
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
      setSvcImageUrl("");
      toast.success(`Added "${data.name}"`);
    } finally {
      setSaving(false);
    }
  }

  async function saveHoursAndGenerate() {
    if (!businessId) return;
    setGenerating(true);
    try {
      const supabase = createClient();
      await supabase.from("business_hours").upsert(
        hours.map((h) => ({
          business_id: businessId,
          day_of_week: h.day_of_week,
          is_open: h.is_open,
          open_time: h.open_time,
          close_time: h.close_time,
        })),
        { onConflict: "business_id,day_of_week" }
      );

      const res = await fetch("/api/ai/website/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          preferences: {
            style: stylePreset,
            hero_hint: heroHint.trim(),
            additional_notes: extraNotes.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to generate website with Gemini.");
        return;
      }

      // Persist any genuine testimonials added during setup
      const cleanTestimonials = testimonials.filter(
        (t) => t.author.trim() && t.quote.trim()
      );
      if (cleanTestimonials.length > 0) {
        await supabase
          .from("website_configs")
          .update({ testimonials: cleanTestimonials })
          .eq("business_id", businessId);
      }

      setWebsite({
        ...data.website,
        testimonials: cleanTestimonials,
      });
      setStep(5);
      toast.success("Website & AI Receptionist generated!");
    } finally {
      setGenerating(false);
    }
  }

  async function runAiEdit(instruction: string, section?: string) {
    if (!businessId || !instruction.trim()) return;
    setEditingAi(true);
    try {
      const res = await fetch("/api/ai/website/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId,
          instruction: instruction.trim(),
          section: section || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "AI edit failed");
        return;
      }
      setWebsite(data.website);
      setAiInstruction("");
      toast.success("Website updated by Gemini!");
    } finally {
      setEditingAi(false);
    }
  }

  async function publishWebsite(publishNow: boolean) {
    if (!businessId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      await supabase
        .from("businesses")
        .update({
          is_published: publishNow,
          onboarding_completed: true,
          onboarding_step: 5,
        })
        .eq("id", businessId);

      await supabase
        .from("website_configs")
        .update({
          is_published: publishNow,
          ...(publishNow ? { published_at: new Date().toISOString() } : {}),
        })
        .eq("business_id", businessId);

      toast.success(
        publishNow
          ? "Your AI website & booking page are live!"
          : "Saved as draft! Opening your workspace."
      );
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBackToChoice}>
          <ArrowLeft className="h-4 w-4" /> Change setup mode
        </Button>
        <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]">
          <Sparkles className="h-3.5 w-3.5" /> AI Website Builder · Step {step} of 5
        </Badge>
      </div>

      {/* STEP 1: Identity */}
      {step === 1 && (
        <div className="booq-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#17251B]">
              Tell Gemini about your business
            </h2>
            <p className="text-sm text-[#69766B]">
              We&apos;ll use these details to craft your website copy, booking page, and AI receptionist knowledge base.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Business Name *</Label>
              <Input
                placeholder="e.g. Verdant Wellness Studio"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!businessId) setSlug(slugify(e.target.value));
                }}
              />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Public URL Slug</Label>
              <Input
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="verdant-wellness"
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 234-5678" />
            </div>
            <div className="sm:col-span-2">
              <Label>Location / Address</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St, City" />
            </div>
            <div>
              <Label>Time Zone</Label>
              <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {Array.from(new Set([timezone, ...COMMON_TIMEZONES])).map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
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
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>What does your business do?</Label>
              <Textarea
                placeholder="Describe your services, approach, and who you serve..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <Label>Primary Brand Color</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-10 w-12 rounded border border-[#E3E9E1]" />
                <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Accent Color</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-10 w-12 rounded border border-[#E3E9E1]" />
                <Input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
              </div>
            </div>
            <div className="sm:col-span-2 grid gap-4 pt-2 border-t border-[#E3E9E1] sm:grid-cols-2">
              <ImageUploadField
                label="Business Logo (optional)"
                value={logoUrl}
                onChange={setLogoUrl}
                businessId={businessId || "draft"}
                folder="logos"
                maxWidthPx={512}
              />
              <ImageUploadField
                label="Custom Favicon (optional)"
                value={faviconUrl}
                onChange={setFaviconUrl}
                businessId={businessId || "draft"}
                folder="favicons"
                maxWidthPx={128}
              />
              <div className="sm:col-span-2">
                <ImageUploadField
                  label="Hero Cover / Banner Image (optional)"
                  value={coverUrl}
                  onChange={setCoverUrl}
                  businessId={businessId || "draft"}
                  folder="heroes"
                  maxWidthPx={1600}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E3E9E1] pt-4">
            <Button onClick={saveIdentity} disabled={saving} size="lg">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue to Services <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: Services */}
      {step === 2 && (
        <div className="booq-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#17251B]">
              Add your core services
            </h2>
            <p className="text-sm text-[#69766B]">
              Your generated website and AI receptionist will pull live pricing and durations directly from these services.
            </p>
          </div>

          <form onSubmit={addService} className="grid gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Service Name *</Label>
              <Input placeholder="e.g. Consultation, Deep Tissue Massage..." value={svcName} onChange={(e) => setSvcName(e.target.value)} />
            </div>
            <div>
              <Label>Duration</Label>
              <div className="flex gap-2">
                {svcDurationUnit !== "tbd" && (
                  <Input
                    type="number"
                    min={1}
                    className="w-24"
                    value={svcDuration}
                    onChange={(e) => setSvcDuration(Number(e.target.value))}
                  />
                )}
                <Select
                  className="flex-1"
                  value={svcDurationUnit}
                  onChange={(e) => {
                    const nextUnit = e.target.value as DurationUnit;
                    setSvcDurationUnit(nextUnit);
                    if (nextUnit === "hours") setSvcDuration(1);
                    else if (nextUnit === "days") setSvcDuration(1);
                    else if (nextUnit === "minutes") setSvcDuration(60);
                  }}
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="tbd">To be discussed</option>
                </Select>
              </div>
            </div>
            <div>
              <Label>Price ({currency})</Label>
              <Input type="number" min={0} step="0.01" value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Short Description</Label>
              <Input placeholder="What's included?" value={svcDesc} onChange={(e) => setSvcDesc(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Service Photo (optional)"
                value={svcImageUrl}
                onChange={setSvcImageUrl}
                businessId={businessId || "draft"}
                folder="services"
                maxWidthPx={900}
              />
            </div>
            <div>
              <Button type="submit" variant="forest" size="sm" disabled={saving}>
                <Plus className="h-4 w-4" /> Add Service
              </Button>
            </div>
          </form>

          {services.length > 0 && (
            <div className="space-y-2">
              {services.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border border-[#E3E9E1] bg-white px-4 py-2.5 text-sm">
                  <div>
                    <span className="font-semibold text-[#17251B]">{s.name}</span>
                    <span className="ml-2 text-xs text-[#69766B]">
                      {formatServiceDuration(s)} · {formatCurrency(s.price_cents, s.currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = createClient();
                      await supabase.from("services").delete().eq("id", s.id);
                      setServices((prev) => prev.filter((item) => item.id !== s.id));
                    }}
                    className="text-rose-600 hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between border-t border-[#E3E9E1] pt-4">
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => setStep(3)} size="lg">
              Continue to Hours <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Operating Hours */}
      {step === 3 && (
        <div className="booq-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#17251B]">
              Set your operating hours
            </h2>
            <p className="text-sm text-[#69766B]">
              Used for live booking slots and answered automatically by your AI receptionist.
            </p>
          </div>
          <div className="space-y-2">
            {hours.map((h, idx) => (
              <div key={h.day_of_week} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E9E1] bg-[#F7F9F6] px-4 py-2">
                <label className="flex w-32 items-center gap-2 text-sm font-medium cursor-pointer">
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
                    <Input type="time" className="h-9 w-32" value={h.open_time} onChange={(e) => {
                      const next = [...hours];
                      next[idx] = { ...h, open_time: e.target.value };
                      setHours(next);
                    }} />
                    <span className="text-xs text-[#69766B]">to</span>
                    <Input type="time" className="h-9 w-32" value={h.close_time} onChange={(e) => {
                      const next = [...hours];
                      next[idx] = { ...h, close_time: e.target.value };
                      setHours(next);
                    }} />
                  </div>
                ) : (
                  <span className="text-xs text-[#69766B]">Closed</span>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-[#E3E9E1] pt-4">
            <Button variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => setStep(4)} size="lg">
              Website Style &amp; Preferences <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: Style & Generate */}
      {step === 4 && (
        <div className="booq-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#17251B]">
              Website style &amp; preferences
            </h2>
            <p className="text-sm text-[#69766B]">
              Gemini will generate your website sections and automatically configure your AI receptionist.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Preferred Style</Label>
              <Select value={stylePreset} onChange={(e) => setStylePreset(e.target.value)}>
                <option value="modern_clean">Modern &amp; Clean</option>
                <option value="minimal">Minimal &amp; Refined</option>
                <option value="editorial">Editorial &amp; Premium</option>
                <option value="warm_boutique">Warm &amp; Approachable</option>
              </Select>
            </div>
            <div>
              <Label>Hero Headline Idea (optional)</Label>
              <Input
                placeholder="Leave blank to let Gemini write it"
                value={heroHint}
                onChange={(e) => setHeroHint(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Anything else to highlight? (optional)</Label>
              <Textarea
                placeholder="e.g. Mention our calm studio atmosphere, easy parking, or 24h cancellation window..."
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 space-y-3 border-t border-[#E3E9E1] pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="mb-0">Genuine Client Testimonials (optional)</Label>
                  <p className="text-xs text-[#69766B]">
                    Add real quotes and optional photos to feature on your landing page.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setTestimonials((prev) => [
                      ...prev,
                      { author: "", role: "", quote: "", photo_url: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Testimonial
                </Button>
              </div>
              {testimonials.map((t, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#17251B]">
                      Testimonial #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTestimonials((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-600 hover:opacity-75 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      placeholder="Client Name"
                      value={t.author}
                      onChange={(e) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, author: e.target.value };
                        setTestimonials(next);
                      }}
                    />
                    <Input
                      placeholder="Role / Service (optional)"
                      value={t.role}
                      onChange={(e) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, role: e.target.value };
                        setTestimonials(next);
                      }}
                    />
                  </div>
                  <Textarea
                    placeholder="Client quote..."
                    value={t.quote}
                    onChange={(e) => {
                      const next = [...testimonials];
                      next[idx] = { ...t, quote: e.target.value };
                      setTestimonials(next);
                    }}
                  />
                  <ImageUploadField
                    label="Client Photo (optional)"
                    value={t.photo_url}
                    onChange={(url) => {
                      const next = [...testimonials];
                      next[idx] = { ...t, photo_url: url };
                      setTestimonials(next);
                    }}
                    businessId={businessId || "draft"}
                    folder="testimonials"
                    maxWidthPx={256}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-between border-t border-[#E3E9E1] pt-4">
            <Button variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={saveHoursAndGenerate} disabled={generating} size="lg">
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating with Gemini...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate Website &amp; AI Receptionist
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* STEP 5: Live Preview, Edit with AI & Publish */}
      {step === 5 && website && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="booq-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={previewDevice === "desktop" ? "forest" : "outline"}
                onClick={() => setPreviewDevice("desktop")}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </Button>
              <Button
                size="sm"
                variant={previewDevice === "mobile" ? "forest" : "outline"}
                onClick={() => setPreviewDevice("mobile")}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </Button>
              <Button size="sm" variant="outline" onClick={() => setStep(1)}>
                Edit Business Info
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => publishWebsite(false)}
                disabled={saving}
              >
                Save as Draft
              </Button>
              <Button
                size="sm"
                onClick={() => publishWebsite(true)}
                disabled={saving}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
                Publish Website
              </Button>
            </div>
          </div>

          {/* Edit with AI Prompt Bar */}
          <div className="booq-card p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAiEdit(aiInstruction);
              }}
              className="flex flex-wrap gap-2"
            >
              <Input
                className="flex-1 min-w-[240px]"
                placeholder='Tell Gemini what to change — e.g. "Make the hero more minimal" or "Add a booking process section"'
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
              />
              <Button type="submit" variant="forest" disabled={editingAi || !aiInstruction.trim()}>
                {editingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                Edit with AI
              </Button>
            </form>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#69766B]">Quick regenerate:</span>
              {["hero", "about", "faqs"].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={editingAi}
                  onClick={() => runAiEdit(`Regenerate the ${sec} section with fresh, polished copy.`, sec)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E3E9E1] bg-[#F7F9F6] px-2.5 py-1 font-medium capitalize text-[#245C35] hover:bg-[#EAF2E6] cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> {sec}
                </button>
              ))}
            </div>
          </div>

          {/* Live Website Preview Frame */}
          <div className="flex justify-center">
            <div
              className={`overflow-hidden rounded-[14px] border border-[#E3E9E1] bg-white shadow-md transition-all duration-300 ${
                previewDevice === "mobile" ? "w-[380px]" : "w-full"
              }`}
            >
              {/* Hero Preview */}
              <div
                className={`relative overflow-hidden ${previewDevice === "mobile" ? "p-5" : "p-8"} text-white`}
                style={{ backgroundColor: accentColor }}
              >
                {coverUrl && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverUrl}
                      alt=""
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-transparent" />
                  </>
                )}
                <div className="relative z-10">
                  {logoUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={logoUrl}
                      alt={name}
                      className="mb-3 h-12 w-12 rounded-[10px] border border-white/25 bg-white object-cover p-1"
                    />
                  )}
                  {website.hero?.badge && (
                    <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                      {website.hero.badge}
                    </span>
                  )}
                  <h1
                    className={`mt-3 font-heading font-extrabold leading-tight break-words ${
                      previewDevice === "mobile" ? "text-2xl" : "text-3xl"
                    }`}
                  >
                    {website.hero?.headline || name}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm text-white/85 break-words">
                    {website.hero?.subheadline || description}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-2 rounded-[9px] px-5 py-2.5 text-sm font-semibold text-white" style={{ backgroundColor: primaryColor }}>
                    {website.hero?.cta_label || "Book an Appointment"}
                  </div>
                </div>
              </div>

              {/* About Preview */}
              {website.about?.body && (
                <div className={`border-b border-[#E3E9E1] ${previewDevice === "mobile" ? "p-5" : "p-8"} space-y-3`}>
                  <h2 className="font-heading text-xl font-bold text-[#17251B]">
                    {website.about.title || "About Us"}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#69766B] break-words">{website.about.body}</p>
                  {Array.isArray(website.about.highlights) && website.about.highlights.length > 0 && (
                    <div
                      className={`grid gap-2.5 pt-2 ${
                        previewDevice === "mobile" ? "grid-cols-1" : "sm:grid-cols-3"
                      }`}
                    >
                      {website.about.highlights.map((hl: string, i: number) => (
                        <div key={i} className="flex items-start gap-2 rounded-lg bg-[#EAF2E6] px-3 py-2.5 text-xs font-semibold text-[#245C35] min-w-0">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span className="break-words">{hl}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Services Preview */}
              <div className={`border-b border-[#E3E9E1] bg-[#F7F9F6] ${previewDevice === "mobile" ? "p-5" : "p-8"} space-y-4`}>
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#17251B]">
                    {website.services_section?.title || "Services"}
                  </h2>
                  <p className="text-xs text-[#69766B]">
                    {website.services_section?.subtitle}
                  </p>
                </div>
                <div
                  className={`grid gap-3 ${
                    previewDevice === "mobile" ? "grid-cols-1" : "sm:grid-cols-2"
                  }`}
                >
                  {services.map((s) => (
                    <div key={s.id} className="overflow-hidden rounded-xl border border-[#E3E9E1] bg-white">
                      {s.image_url && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={s.image_url}
                          alt={s.name}
                          className="h-28 w-full border-b border-[#E3E9E1] object-cover"
                        />
                      )}
                      <div className="p-4">
                        <p className="font-heading text-sm font-bold text-[#17251B]">{s.name}</p>
                        <p className="mt-1 text-xs text-[#69766B]">
                          {formatServiceDuration(s)} · {formatCurrency(s.price_cents, s.currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Extra Sections */}
              {Array.isArray(website.extra_sections) &&
                website.extra_sections.map((sec: any, idx: number) => (
                  <div key={idx} className={`border-b border-[#E3E9E1] ${previewDevice === "mobile" ? "p-5" : "p-8"} space-y-2`}>
                    <h3 className="font-heading text-lg font-bold text-[#17251B]">{sec.title}</h3>
                    <p className="text-sm text-[#69766B] break-words">{sec.body}</p>
                  </div>
                ))}

              {/* Footer Preview */}
              <div
                className={`bg-[#17251B] ${
                  previewDevice === "mobile"
                    ? "flex-col items-start gap-2 px-5 py-4"
                    : "items-center justify-between px-8 py-5"
                } flex text-xs text-white/75`}
              >
                <span className="break-words">{website.footer?.tagline || name}</span>
                <a href={`/book/${slug}`} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[#A9D48F] hover:underline">
                  /book/{slug} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
