"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, ExternalLink, Globe, Plus, Save, Trash2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { ImageUploadField } from "@/components/ui/image-upload";
import { RollingText } from "@/components/motion/motion-primitives";
import { slugify } from "@/lib/utils";

export function BookingPageBuilderClient({
  business,
  settings,
  initialQuestions,
  initialWebsite,
}: {
  business: any;
  settings: any;
  initialQuestions: any[];
  initialWebsite?: any | null;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [slug, setSlug] = useState(business.slug || "");
  const [description, setDescription] = useState(business.description || "");
  const [logoUrl, setLogoUrl] = useState(business.logo_url || "");
  const [faviconUrl, setFaviconUrl] = useState(business.favicon_url || "");
  const [coverUrl, setCoverUrl] = useState(business.cover_url || "");
  const [primaryColor, setPrimaryColor] = useState(business.brand_primary_color || "#78B957");
  const [accentColor, setAccentColor] = useState(business.brand_accent_color || "#245C35");
  const [isPublished, setIsPublished] = useState<boolean>(business.is_published);
  const [instructions, setInstructions] = useState(settings?.booking_instructions || "");
  const [cancellationPolicy, setCancellationPolicy] = useState(
    settings?.cancellation_policy || ""
  );
  const [faqs, setFaqs] = useState<Array<{ question: string; answer: string }>>(
    Array.isArray(settings?.faqs) ? settings.faqs : []
  );
  const [testimonials, setTestimonials] = useState<
    Array<{ author: string; role: string; quote: string; photo_url: string }>
  >(
    Array.isArray(initialWebsite?.testimonials)
      ? initialWebsite.testimonials
      : []
  );
  const [questions, setQuestions] = useState(initialQuestions);
  const [newQuestion, setNewQuestion] = useState("");
  const [newQRequired, setNewQRequired] = useState(false);

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/book/${slug}`
      : `/book/${slug}`;

  async function saveBuilder() {
    setSaving(true);
    try {
      const supabase = createClient();
      const cleanSlug = slugify(slug || business.name);
      const { error: bizErr } = await supabase
        .from("businesses")
        .update({
          slug: cleanSlug,
          description: description.trim(),
          logo_url: logoUrl || null,
          favicon_url: faviconUrl || null,
          cover_url: coverUrl || null,
          brand_primary_color: primaryColor,
          brand_accent_color: accentColor,
          is_published: isPublished,
        })
        .eq("id", business.id);
      if (bizErr) {
        toast.error(bizErr.message);
        return;
      }

      await supabase.from("website_configs").upsert(
        {
          business_id: business.id,
          testimonials: testimonials.filter((t) => t.author.trim() && t.quote.trim()),
          is_published: isPublished,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "business_id" }
      );

      const { error: setErr } = await supabase
        .from("business_settings")
        .update({
          booking_instructions: instructions.trim(),
          cancellation_policy: cancellationPolicy.trim(),
          faqs: faqs.filter((f) => f.question.trim()),
        })
        .eq("business_id", business.id);
      if (setErr) {
        toast.error(setErr.message);
        return;
      }

      setSlug(cleanSlug);
      toast.success("Booking page updated!");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function addQuestion() {
    if (!newQuestion.trim()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("booking_questions")
      .insert({
        business_id: business.id,
        question: newQuestion.trim(),
        is_required: newQRequired,
        is_active: true,
      })
      .select("*")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setQuestions((prev) => [...prev, data]);
    setNewQuestion("");
    setNewQRequired(false);
    toast.success("Custom booking question added");
  }

  async function deleteQuestion(id: string) {
    const supabase = createClient();
    await supabase.from("booking_questions").delete().eq("id", id);
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Booking Page Builder"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Customize your public booking experience, policies, FAQs, and intake questions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            className={
              isPublished
                ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }
          >
            {isPublished ? "Published Live" : "Draft Mode"}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              navigator.clipboard.writeText(publicUrl);
              toast.success("Public booking URL copied!");
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Copy Link
          </Button>
          <a href={`/book/${slug}`} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-3.5 w-3.5" /> Open Live Page
            </Button>
          </a>
          <Button size="sm" onClick={saveBuilder} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Branding &amp; Publishing</CardTitle>
              <CardDescription>URL, colors, description, and live status</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-center justify-between rounded-[10px] border border-[#A9D48F] bg-[#EAF2E6]/60 p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-bold text-[#245C35]">
                    Publish Public Booking Page
                  </p>
                  <p className="text-xs text-[#245C35]/80">
                    When off, customers cannot access your booking link.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#245C35]"
                />
              </label>

              <div>
                <Label>Public URL Slug</Label>
                <div className="flex items-center">
                  <span className="inline-flex h-10 items-center rounded-l-[9px] border border-r-0 border-[#E3E9E1] bg-[#F0F4EE] px-3 text-xs text-[#69766B]">
                    /book/
                  </span>
                  <Input
                    className="rounded-l-none"
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Header Accent Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-10 w-12 cursor-pointer rounded border border-[#E3E9E1]"
                    />
                    <Input
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label>Primary Button Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-12 cursor-pointer rounded border border-[#E3E9E1]"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <ImageUploadField
                label="Business Logo"
                value={logoUrl}
                onChange={setLogoUrl}
                businessId={business.id}
                folder="logos"
                maxWidthPx={512}
                helperText="Displayed in your public website header."
              />

              <ImageUploadField
                label="Custom Favicon"
                value={faviconUrl}
                onChange={setFaviconUrl}
                businessId={business.id}
                folder="favicons"
                maxWidthPx={128}
                helperText="Square PNG, SVG, or ICO shown in your visitors' browser tab."
              />

              <ImageUploadField
                label="Hero Background / Cover Image"
                value={coverUrl}
                onChange={setCoverUrl}
                businessId={business.id}
                folder="heroes"
                maxWidthPx={1600}
                helperText="Optional hero banner photo behind your headline."
              />

              <div>
                <Label>Public Description</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <Label>Booking Instructions</Label>
                <Textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>

              <div>
                <Label>Cancellation Policy</Label>
                <Textarea
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Custom Booking Questions */}
          <Card>
            <CardHeader>
              <CardTitle>Custom Booking Questions</CardTitle>
              <CardDescription>
                Collect extra information from customers during checkout
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Any allergies or special requests?"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                />
                <Button type="button" variant="forest" onClick={addQuestion}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#69766B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newQRequired}
                  onChange={(e) => setNewQRequired(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#245C35]"
                />
                Mark new question as required
              </label>

              {questions.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{q.question}</strong>{" "}
                    {q.is_required && <span className="text-rose-600">(Required)</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(q.id)}
                    className="text-rose-600 hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Testimonials */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Customer Testimonials</CardTitle>
                <CardDescription>
                  Add genuine customer quotes with optional photos
                </CardDescription>
              </div>
              <Button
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
            </CardHeader>
            <CardContent className="space-y-4">
              {testimonials.length === 0 ? (
                <p className="text-xs text-[#69766B]">
                  No testimonials added yet. Only genuine testimonials you add will appear on your website.
                </p>
              ) : (
                testimonials.map((t, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#17251B]">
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
                        placeholder="Customer Name"
                        value={t.author}
                        onChange={(e) => {
                          const next = [...testimonials];
                          next[idx] = { ...t, author: e.target.value };
                          setTestimonials(next);
                        }}
                      />
                      <Input
                        placeholder="Role or Service (optional)"
                        value={t.role}
                        onChange={(e) => {
                          const next = [...testimonials];
                          next[idx] = { ...t, role: e.target.value };
                          setTestimonials(next);
                        }}
                      />
                    </div>
                    <Textarea
                      placeholder="Customer quote..."
                      value={t.quote}
                      onChange={(e) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, quote: e.target.value };
                        setTestimonials(next);
                      }}
                    />
                    <ImageUploadField
                      label="Customer Photo (optional)"
                      value={t.photo_url || ""}
                      onChange={(url) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, photo_url: url };
                        setTestimonials(next);
                      }}
                      businessId={business.id}
                      folder="testimonials"
                      maxWidthPx={256}
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* FAQs */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Frequently Asked Questions</CardTitle>
                <CardDescription>Displayed in the booking sidebar</CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setFaqs((prev) => [...prev, { question: "", answer: "" }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add FAQ
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {faqs.map((f, idx) => (
                <div key={idx} className="space-y-2 rounded-[9px] border border-[#E3E9E1] p-3">
                  <Input
                    placeholder="Question"
                    value={f.question}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...f, question: e.target.value };
                      setFaqs(next);
                    }}
                  />
                  <Textarea
                    placeholder="Answer"
                    value={f.answer}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...f, answer: e.target.value };
                      setFaqs(next);
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Live Preview */}
        <Card className="h-fit sticky top-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#245C35]" /> Live Preview
            </CardTitle>
            <CardDescription>{publicUrl}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6]">
              <div
                className="p-5 text-white"
                style={{ backgroundColor: accentColor }}
              >
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
                  {business.category}
                </span>
                <h3 className="mt-2 font-heading text-lg font-extrabold">
                  {business.name}
                </h3>
                <p className="mt-1 text-xs text-white/85">
                  {description || "Your business description appears here."}
                </p>
              </div>
              <div className="p-5 space-y-3">
                <div className="rounded-lg border border-[#E3E9E1] bg-white p-3.5">
                  <p className="text-xs font-bold text-[#17251B]">Select a service</p>
                  <p className="mt-1 text-[11px] text-[#69766B]">
                    Customers browse your active services, select a specialist, and pick real-time open slots.
                  </p>
                  <div
                    className="mt-3 inline-block rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Book Appointment
                  </div>
                </div>
                {instructions && (
                  <div className="rounded-lg border border-[#E3E9E1] bg-white p-3 text-[11px] text-[#69766B]">
                    <strong className="text-[#17251B]">Instructions:</strong> {instructions}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
