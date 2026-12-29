"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Italic,
  LayoutGrid,
  Loader2,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Type,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { ImageUploadField } from "@/components/ui/image-upload";
import { BookingGallerySection } from "@/components/booking/booking-gallery";
import { RollingText } from "@/components/motion/motion-primitives";
import { slugify } from "@/lib/utils";
import {
  DEFAULT_BOOKING_THEME,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  FONT_WEIGHT_OPTIONS,
  LETTER_SPACING_OPTIONS,
  TYPOGRAPHY_ELEMENT_META,
  blendHexOnBg,
  ensureReadableColor,
  getBookingThemeGoogleFontsUrl,
  getContrastText,
  hexToRgba,
  resolveBookingTheme,
  resolveElementTextStyle,
  type BookingPageTheme,
  type GalleryHeightPreset,
  type GalleryLayoutMode,
  type GalleryScrollSpeed,
  type TextAlignOption,
  type TextStyleSpec,
  type TypographyElementKey,
} from "@/lib/booking-theme";

function ColorPickerField({
  label,
  value,
  onChange,
  allowClear = false,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  allowClear?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <Label className="mb-0">{label}</Label>
        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-[11px] font-medium text-[#69766B] hover:text-[#17251B] cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#245C35"}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-11 shrink-0 cursor-pointer rounded-[8px] border border-[#E3E9E1] bg-white p-0.5"
        />
        <Input
          value={value}
          placeholder="#245C35"
          onChange={(e) => onChange(e.target.value)}
          className="h-10 min-w-0 flex-1 font-mono text-xs"
        />
      </div>
    </div>
  );
}

export function BookingPageBuilderClient({
  business,
  settings,
  initialQuestions,
  initialWebsite,
  initialReviews = [],
}: {
  business: any;
  settings: any;
  initialQuestions: any[];
  initialWebsite?: any | null;
  initialReviews?: Array<{
    id: string;
    reviewer_name: string;
    reviewer_email?: string | null;
    rating: number;
    comment: string;
    created_at: string;
  }>;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const initialTheme = useMemo(
    () => resolveBookingTheme(business, settings),
    [business, settings]
  );

  const [slug, setSlug] = useState(business.slug || "");
  const [heroHeadline, setHeroHeadline] = useState(
    initialWebsite?.hero?.headline || business.name || ""
  );
  const [heroSubheadline, setHeroSubheadline] = useState(
    initialWebsite?.hero?.subheadline || business.description || ""
  );
  const [description, setDescription] = useState(business.description || "");
  const [logoUrl, setLogoUrl] = useState(business.logo_url || "");
  const [faviconUrl, setFaviconUrl] = useState(business.favicon_url || "");
  const [coverUrl, setCoverUrl] = useState(business.cover_url || "");
  const [theme, setTheme] = useState<BookingPageTheme>(initialTheme);
  const [typographyTarget, setTypographyTarget] = useState<
    "global" | TypographyElementKey
  >("global");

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
  const [gallery, setGallery] = useState<
    Array<{ url: string; title: string; caption: string }>
  >(
    Array.isArray(initialWebsite?.gallery) ? initialWebsite.gallery : []
  );
  const [questions, setQuestions] = useState(initialQuestions);
  const [reviews, setReviews] = useState(initialReviews);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [newQuestion, setNewQuestion] = useState("");
  const [newQRequired, setNewQRequired] = useState(false);

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/book/${slug}`
      : `/book/${slug}`;

  const googleFontsUrl = useMemo(
    () => getBookingThemeGoogleFontsUrl(theme),
    [theme]
  );

  const activeTextSpec: TextStyleSpec =
    typographyTarget === "global"
      ? theme.typography.global
      : theme.typography.elements[typographyTarget] || {};

  function updateActiveTextSpec(patch: Partial<TextStyleSpec>) {
    setTheme((prev) => {
      if (typographyTarget === "global") {
        return {
          ...prev,
          typography: {
            ...prev.typography,
            global: { ...prev.typography.global, ...patch },
          },
        };
      }
      return {
        ...prev,
        typography: {
          ...prev.typography,
          elements: {
            ...prev.typography.elements,
            [typographyTarget]: {
              ...(prev.typography.elements[typographyTarget] || {}),
              ...patch,
            },
          },
        },
      };
    });
  }

  function resetActiveTextSpec() {
    setTheme((prev) => {
      if (typographyTarget === "global") {
        return {
          ...prev,
          typography: { ...prev.typography, global: {} },
        };
      }
      const nextElements = { ...prev.typography.elements };
      delete nextElements[typographyTarget];
      return {
        ...prev,
        typography: { ...prev.typography, elements: nextElements },
      };
    });
  }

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
          brand_primary_color: theme.primaryColor,
          brand_accent_color: theme.accentColor,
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
          hero: {
            ...(initialWebsite?.hero || {}),
            headline: heroHeadline.trim() || business.name,
            subheadline: heroSubheadline.trim(),
          },
          testimonials: testimonials.filter((t) => t.author.trim() && t.quote.trim()),
          gallery: gallery.filter((g) => g.url.trim()),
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
          booking_theme: theme,
        })
        .eq("business_id", business.id);
      if (setErr) {
        toast.error(setErr.message);
        return;
      }

      setSlug(cleanSlug);
      toast.success("Booking page theme & settings saved!");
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

  async function deleteReview(id: string) {
    setDeletingReviewId(id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("business_reviews")
        .delete()
        .eq("id", id);
      if (error) {
        toast.error(error.message || "Unable to remove review.");
        return;
      }
      setReviews((prev) => prev.filter((r) => r.id !== id));
      toast.success("Review removed from your booking page.");
      router.refresh();
    } finally {
      setDeletingReviewId(null);
    }
  }

  const primaryBtnText = getContrastText(theme.primaryColor);
  const accentText = getContrastText(theme.accentColor);
  const previewSurfaceText = ensureReadableColor(
    theme.textColor,
    theme.surfaceColor
  );
  const previewSurfaceMuted = ensureReadableColor(
    theme.mutedTextColor,
    theme.surfaceColor,
    previewSurfaceText,
    3.5
  );
  const previewPageText = ensureReadableColor(
    theme.textColor,
    theme.pageBgColor
  );
  const previewPageMuted = ensureReadableColor(
    theme.mutedTextColor,
    theme.pageBgColor,
    previewPageText,
    3.5
  );
  const headerTextColor = theme.enableHeaderAccent
    ? accentText
    : previewPageText;
  const headerMutedColor = theme.enableHeaderAccent
    ? hexToRgba(headerTextColor, 0.85)
    : previewPageMuted;
  const previewTintBg = blendHexOnBg(theme.primaryColor, 0.14, theme.surfaceColor);
  const previewTintText = ensureReadableColor(
    theme.accentColor,
    previewTintBg,
    previewSurfaceText
  );
  const previewAccentOnSurface = ensureReadableColor(
    theme.accentColor,
    theme.surfaceColor,
    previewSurfaceText
  );

  return (
    <div className="space-y-6">
      {googleFontsUrl && (
        // eslint-disable-next-line @next/next/no-page-custom-font
        <link rel="stylesheet" href={googleFontsUrl} />
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Booking Page Builder"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Customize your public booking colors, typography, layout branding, policies, and FAQs.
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

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="space-y-6 lg:col-span-7">
          {/* Branding, Header Toggle & Full Color Palette */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-[#245C35]" />
                  Branding &amp; Color Palette
                </CardTitle>
                <CardDescription>
                  Applied automatically across headers, buttons, cards, borders, icons, and progress steps
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setTheme((prev) => ({
                    ...DEFAULT_BOOKING_THEME,
                    typography: prev.typography,
                  }))
                }
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Colors
              </Button>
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

              {/* Enable Header Accent Color Toggle */}
              <div className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#17251B]">
                      Enable Header Accent Color
                    </p>
                    <p className="text-xs text-[#69766B]">
                      {coverUrl
                        ? "Disabled automatically when a header image is uploaded. Turn off to showcase your header image cleanly."
                        : "Turn off to use your uploaded header image or a clean transparent header matching your page background."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={theme.enableHeaderAccent}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        enableHeaderAccent: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#245C35]"
                  />
                </label>

                {theme.enableHeaderAccent && (
                  <ColorPickerField
                    label="Header Accent Color"
                    value={theme.accentColor}
                    onChange={(val) =>
                      setTheme((prev) => ({ ...prev, accentColor: val }))
                    }
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ColorPickerField
                  label="Primary Button & Highlight"
                  value={theme.primaryColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, primaryColor: val }))
                  }
                />
                {!theme.enableHeaderAccent && (
                  <ColorPickerField
                    label="Brand Emphasis & Active Step"
                    value={theme.accentColor}
                    onChange={(val) =>
                      setTheme((prev) => ({ ...prev, accentColor: val }))
                    }
                  />
                )}
                <ColorPickerField
                  label="Page Background"
                  value={theme.pageBgColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, pageBgColor: val }))
                  }
                />
                <ColorPickerField
                  label="Card & Surface Background"
                  value={theme.surfaceColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, surfaceColor: val }))
                  }
                />
                <ColorPickerField
                  label="Borders & Dividers"
                  value={theme.borderColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, borderColor: val }))
                  }
                />
                <ColorPickerField
                  label="Primary Text Color"
                  value={theme.textColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, textColor: val }))
                  }
                />
                <ColorPickerField
                  label="Secondary / Muted Text"
                  value={theme.mutedTextColor}
                  onChange={(val) =>
                    setTheme((prev) => ({ ...prev, mutedTextColor: val }))
                  }
                />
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
                onChange={(url) => {
                  setCoverUrl(url);
                  if (url) {
                    setTheme((prev) => ({
                      ...prev,
                      enableHeaderAccent: false,
                    }));
                  }
                }}
                businessId={business.id}
                folder="heroes"
                maxWidthPx={1600}
                helperText="Uploading a header image automatically disables the header accent color."
              />
            </CardContent>
          </Card>

          {/* Typography & Text Styling */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Type className="h-4 w-4 text-[#245C35]" />
                  Typography &amp; Text Styling
                </CardTitle>
                <CardDescription>
                  Set global typography defaults or override individual elements independently
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetActiveTextSpec}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset{" "}
                {typographyTarget === "global" ? "Global" : "Element"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Target Selector */}
              <div className="space-y-2">
                <Label>Customize Element</Label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTypographyTarget("global")}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      typographyTarget === "global"
                        ? "bg-[#245C35] text-white"
                        : "border border-[#E3E9E1] bg-[#F7F9F6] text-[#17251B] hover:border-[#78B957]"
                    }`}
                  >
                    Global Defaults
                  </button>
                  {TYPOGRAPHY_ELEMENT_META.map((item) => {
                    const hasOverride =
                      Object.keys(theme.typography.elements[item.key] || {}).length > 0;
                    const active = typographyTarget === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTypographyTarget(item.key)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-[#245C35] text-white font-semibold"
                            : "border border-[#E3E9E1] bg-white text-[#69766B] hover:border-[#78B957] hover:text-[#17251B]"
                        }`}
                      >
                        <span>{item.label}</span>
                        {hasOverride && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              active ? "bg-[#A9D48F]" : "bg-[#78B957]"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#69766B]">
                  {typographyTarget === "global"
                    ? "Global defaults apply across the entire booking page unless overridden on a specific element."
                    : TYPOGRAPHY_ELEMENT_META.find((m) => m.key === typographyTarget)
                        ?.description}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Font Family</Label>
                  <Select
                    value={activeTextSpec.fontFamily || ""}
                    onChange={(e) =>
                      updateActiveTextSpec({
                        fontFamily: e.target.value || undefined,
                      })
                    }
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f.label} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label>Font Size</Label>
                  <Select
                    value={activeTextSpec.fontSize || ""}
                    onChange={(e) =>
                      updateActiveTextSpec({
                        fontSize: e.target.value || undefined,
                      })
                    }
                  >
                    {FONT_SIZE_OPTIONS.map((s) => (
                      <option key={s.label} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label>Font Weight</Label>
                  <Select
                    value={activeTextSpec.fontWeight || ""}
                    onChange={(e) =>
                      updateActiveTextSpec({
                        fontWeight: e.target.value || undefined,
                      })
                    }
                  >
                    {FONT_WEIGHT_OPTIONS.map((w) => (
                      <option key={w.label} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label>Letter Spacing</Label>
                  <Select
                    value={activeTextSpec.letterSpacing || ""}
                    onChange={(e) =>
                      updateActiveTextSpec({
                        letterSpacing: e.target.value || undefined,
                      })
                    }
                  >
                    {LETTER_SPACING_OPTIONS.map((ls) => (
                      <option key={ls.label} value={ls.value}>
                        {ls.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <ColorPickerField
                  label="Text Color Override"
                  value={activeTextSpec.color || ""}
                  onChange={(val) =>
                    updateActiveTextSpec({ color: val || undefined })
                  }
                  allowClear
                />

                <div>
                  <Label>Style &amp; Alignment</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-[8px] border border-[#E3E9E1] bg-white p-0.5">
                      <button
                        type="button"
                        title="Bold"
                        onClick={() =>
                          updateActiveTextSpec({
                            bold: activeTextSpec.bold ? undefined : true,
                          })
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
                          activeTextSpec.bold
                            ? "bg-[#245C35] text-white"
                            : "text-[#69766B] hover:text-[#17251B]"
                        }`}
                      >
                        <Bold className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Italic"
                        onClick={() =>
                          updateActiveTextSpec({
                            italic: activeTextSpec.italic ? undefined : true,
                          })
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
                          activeTextSpec.italic
                            ? "bg-[#245C35] text-white"
                            : "text-[#69766B] hover:text-[#17251B]"
                        }`}
                      >
                        <Italic className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="inline-flex rounded-[8px] border border-[#E3E9E1] bg-white p-0.5">
                      {(
                        [
                          { value: "left", icon: AlignLeft, label: "Align Left" },
                          { value: "center", icon: AlignCenter, label: "Align Center" },
                          { value: "right", icon: AlignRight, label: "Align Right" },
                        ] as Array<{
                          value: TextAlignOption;
                          icon: typeof AlignLeft;
                          label: string;
                        }>
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const selected = activeTextSpec.align === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            title={opt.label}
                            onClick={() =>
                              updateActiveTextSpec({
                                align: selected ? undefined : opt.value,
                              })
                            }
                            className={`flex h-9 w-9 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#245C35] text-white"
                                : "text-[#69766B] hover:text-[#17251B]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Content & Policies */}
          <Card>
            <CardHeader>
              <CardTitle>Header Text, Content &amp; Policies</CardTitle>
              <CardDescription>Edit your public header headline, subheadline, booking instructions, and cancellation terms</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Header Headline</Label>
                <Input
                  placeholder={business.name}
                  value={heroHeadline}
                  onChange={(e) => setHeroHeadline(e.target.value)}
                />
              </div>

              <div>
                <Label>Header Subheadline</Label>
                <Textarea
                  placeholder="Welcome message shown directly under your header headline..."
                  value={heroSubheadline}
                  onChange={(e) => {
                    setHeroSubheadline(e.target.value);
                    setDescription(e.target.value);
                  }}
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

          {/* Photo Gallery */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-[#245C35]" />
                  Photo Gallery &amp; Showcase
                </CardTitle>
                <CardDescription>
                  Showcase your workspace, portfolio, facilities, or past work on your booking page
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setGallery((prev) => [
                    ...prev,
                    { url: "", title: "", caption: "" },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Photo
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Gallery Layout Customization */}
              <div className="rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-4">
                <div>
                  <Label className="mb-2">Gallery Presentation Style</Label>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        {
                          mode: "carousel" as GalleryLayoutMode,
                          title: "Infinite Moving Carousel",
                          desc: "Seamless continuous horizontal loop with adjustable speed",
                          icon: Play,
                        },
                        {
                          mode: "collage" as GalleryLayoutMode,
                          title: "Interactive Grid Collage",
                          desc: "Balanced multi-size collage with click-to-expand lightbox",
                          icon: LayoutGrid,
                        },
                      ]
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = theme.galleryLayout.mode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() =>
                            setTheme((prev) => ({
                              ...prev,
                              galleryLayout: {
                                ...prev.galleryLayout,
                                mode: opt.mode,
                              },
                            }))
                          }
                          className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? "border-[#245C35] bg-[#EAF2E6]/70 ring-1 ring-[#245C35]"
                              : "border-[#E3E9E1] bg-white hover:border-[#A9D48F]"
                          }`}
                        >
                          <div
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              active
                                ? "bg-[#245C35] text-white"
                                : "bg-[#F0F4EE] text-[#245C35]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#17251B]">
                              {opt.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#69766B]">
                              {opt.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {theme.galleryLayout.mode === "carousel" && (
                    <div>
                      <Label>Scrolling Speed</Label>
                      <Select
                        value={theme.galleryLayout.speed}
                        onChange={(e) =>
                          setTheme((prev) => ({
                            ...prev,
                            galleryLayout: {
                              ...prev.galleryLayout,
                              speed: e.target.value as GalleryScrollSpeed,
                            },
                          }))
                        }
                      >
                        <option value="slow">Slow &amp; Relaxed</option>
                        <option value="medium">Medium (Recommended)</option>
                        <option value="fast">Fast &amp; Energetic</option>
                      </Select>
                    </div>
                  )}

                  <div>
                    <Label>Gallery Height</Label>
                    <Select
                      value={theme.galleryLayout.height}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          galleryLayout: {
                            ...prev.galleryLayout,
                            height: e.target.value as GalleryHeightPreset,
                          },
                        }))
                      }
                    >
                      <option value="compact">Compact</option>
                      <option value="medium">Medium (Balanced)</option>
                      <option value="tall">Tall Showcase</option>
                    </Select>
                  </div>

                  <div>
                    <Label>Image Spacing</Label>
                    <Select
                      value={String(theme.galleryLayout.spacing)}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          galleryLayout: {
                            ...prev.galleryLayout,
                            spacing: Number(e.target.value),
                          },
                        }))
                      }
                    >
                      <option value="8">Tight (8px)</option>
                      <option value="14">Balanced (14px)</option>
                      <option value="20">Spacious (20px)</option>
                      <option value="28">Airy (28px)</option>
                    </Select>
                  </div>

                  <div>
                    <Label>Corner Radius</Label>
                    <Select
                      value={String(theme.galleryLayout.cornerRadius)}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          galleryLayout: {
                            ...prev.galleryLayout,
                            cornerRadius: Number(e.target.value),
                          },
                        }))
                      }
                    >
                      <option value="0">Sharp (0px)</option>
                      <option value="8">Subtle (8px)</option>
                      <option value="14">Rounded (14px)</option>
                      <option value="20">Soft Large (20px)</option>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  {theme.galleryLayout.mode === "carousel" && (
                    <label className="flex items-center gap-2 text-xs font-medium text-[#17251B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={theme.galleryLayout.pauseOnHover}
                        onChange={(e) =>
                          setTheme((prev) => ({
                            ...prev,
                            galleryLayout: {
                              ...prev.galleryLayout,
                              pauseOnHover: e.target.checked,
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-[#245C35]"
                      />
                      Pause on hover / touch
                    </label>
                  )}

                  <label className="flex items-center gap-2 text-xs font-medium text-[#17251B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={theme.galleryLayout.showCaptions}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          galleryLayout: {
                            ...prev.galleryLayout,
                            showCaptions: e.target.checked,
                          },
                        }))
                      }
                      className="h-3.5 w-3.5 accent-[#245C35]"
                    />
                    Show titles &amp; captions
                  </label>
                </div>
              </div>

              {gallery.length === 0 ? (
                <p className="text-xs text-[#69766B]">
                  No gallery photos added yet. Click &ldquo;Add Photo&rdquo; to build a visual showcase for your visitors.
                </p>
              ) : (
                gallery.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#17251B]">
                        Photo #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setGallery((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-600 hover:opacity-75 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <ImageUploadField
                      label="Gallery Image"
                      value={item.url}
                      onChange={(url) => {
                        const next = [...gallery];
                        next[idx] = { ...item, url };
                        setGallery(next);
                      }}
                      businessId={business.id}
                      folder="gallery"
                      maxWidthPx={1400}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        placeholder="Title (optional)"
                        value={item.title}
                        onChange={(e) => {
                          const next = [...gallery];
                          next[idx] = { ...item, title: e.target.value };
                          setGallery(next);
                        }}
                      />
                      <Input
                        placeholder="Short caption (optional)"
                        value={item.caption}
                        onChange={(e) => {
                          const next = [...gallery];
                          next[idx] = { ...item, caption: e.target.value };
                          setGallery(next);
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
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

          {/* Customer Reviews & Ratings Moderation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
                Customer Ratings &amp; Reviews ({reviews.length})
              </CardTitle>
              <CardDescription>
                Reviews submitted by visitors on your public booking page. Remove any inappropriate or unwanted review anytime.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reviews.length === 0 ? (
                <p className="text-xs text-[#69766B]">
                  No customer reviews yet. Visitors can submit ratings and comments directly on your public booking page.
                </p>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-start justify-between gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#17251B]">
                          {rev.reviewer_name}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3 w-3 ${
                                s <= rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-[#CBD5CE]"
                              }`}
                            />
                          ))}
                        </span>
                        <span className="text-[11px] text-[#69766B]">
                          {new Date(rev.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {rev.reviewer_email && (
                        <p className="text-[11px] text-[#69766B]">
                          {rev.reviewer_email}
                        </p>
                      )}
                      <p className="text-xs leading-relaxed text-[#17251B] break-words">
                        {rev.comment}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={deletingReviewId === rev.id}
                      onClick={() => deleteReview(rev.id)}
                      className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      {deletingReviewId === rev.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Remove
                    </Button>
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

        {/* Live Preview Column */}
        <Card className="h-fit lg:sticky lg:top-20 lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#245C35]" /> Live Preview
            </CardTitle>
            <CardDescription className="truncate">{publicUrl}</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="overflow-hidden rounded-[12px] border"
              style={{
                backgroundColor: theme.pageBgColor,
                borderColor: theme.borderColor,
                color: theme.textColor,
              }}
            >
              {/* Preview Header */}
              <div
                className="relative overflow-hidden p-5 border-b"
                style={{
                  backgroundColor: theme.enableHeaderAccent
                    ? theme.accentColor
                    : "transparent",
                  borderColor: theme.borderColor,
                  color: headerTextColor,
                }}
              >
                {!theme.enableHeaderAccent && coverUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={coverUrl}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div
                  className={
                    !theme.enableHeaderAccent && coverUrl
                      ? "relative z-10 flex items-start gap-3 rounded-[12px] border p-3.5 backdrop-blur-md shadow-xs"
                      : "relative z-10 flex items-start gap-3"
                  }
                  style={
                    !theme.enableHeaderAccent && coverUrl
                      ? {
                          backgroundColor: hexToRgba(theme.surfaceColor, 0.76),
                          borderColor: hexToRgba("#FFFFFF", 0.55),
                        }
                      : undefined
                  }
                >
                  {logoUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={logoUrl}
                      alt={business.name}
                      className="h-10 w-10 shrink-0 rounded-[9px] border bg-white object-cover p-0.5"
                      style={{ borderColor: theme.borderColor }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-heading text-lg font-extrabold leading-tight"
                      style={resolveElementTextStyle(theme, "headings", headerTextColor)}
                    >
                      {heroHeadline.trim() || business.name}
                    </h3>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={resolveElementTextStyle(
                        theme,
                        "descriptions",
                        headerMutedColor
                      )}
                    >
                      {heroSubheadline || "Your business description appears here."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-3.5">
                {/* Preview 5-Step Progress Indicator */}
                <div
                  className="rounded-[10px] border px-2.5 py-3"
                  style={{
                    backgroundColor: theme.surfaceColor,
                    borderColor: theme.borderColor,
                  }}
                >
                  <div className="grid grid-cols-5 gap-1 text-center">
                    {["Service", "Staff", "Time", "Info", "Review"].map((lbl, idx) => {
                      const done = idx === 0;
                      const active = idx === 1;
                      return (
                        <div key={lbl} className="flex flex-col items-center">
                          <div
                            className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold"
                            style={
                              active
                                ? {
                                    backgroundColor: theme.accentColor,
                                    color: accentText,
                                    boxShadow: `0 0 0 3px ${hexToRgba(theme.primaryColor, 0.22)}`,
                                  }
                                : done
                                ? {
                                    backgroundColor: theme.primaryColor,
                                    color: primaryBtnText,
                                  }
                                : {
                                    backgroundColor: theme.surfaceColor,
                                    border: `1.5px solid ${theme.borderColor}`,
                                    color: theme.mutedTextColor,
                                  }
                            }
                          >
                            {done ? <Check className="h-3 w-3" /> : idx + 1}
                          </div>
                          <span
                            className="mt-1 text-[9px] font-semibold"
                            style={resolveElementTextStyle(
                              theme,
                              "progressLabels",
                              active
                                ? theme.textColor
                                : done
                                ? theme.accentColor
                                : theme.mutedTextColor
                            )}
                          >
                            {lbl}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Preview 16:9 Service Card */}
                <div
                  className="overflow-hidden rounded-[11px] border-2"
                  style={{
                    backgroundColor: theme.surfaceColor,
                    borderColor: theme.primaryColor,
                    boxShadow: `0 8px 20px -8px ${hexToRgba(theme.accentColor, 0.22)}`,
                  }}
                >
                  <div
                    className="aspect-video w-full flex items-center justify-center text-[11px] font-medium border-b"
                    style={{
                      backgroundColor: previewTintBg,
                      borderColor: theme.borderColor,
                      color: previewTintText,
                    }}
                  >
                    16:9 Service Photo
                  </div>
                  <div className="p-3.5 space-y-2">
                    <p
                      className="font-heading text-sm font-bold"
                      style={resolveElementTextStyle(theme, "serviceNames", previewSurfaceText)}
                    >
                      Signature Consultation
                    </p>
                    <p
                      className="text-[11px] leading-relaxed"
                      style={resolveElementTextStyle(
                        theme,
                        "descriptions",
                        previewSurfaceMuted
                      )}
                    >
                      Personalized 60-minute session tailored to your goals.
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
                        style={{
                          backgroundColor: previewTintBg,
                          color: previewTintText,
                        }}
                      >
                        <Clock className="h-3 w-3" style={{ color: previewTintText }} />
                        60 min
                      </span>
                    </div>
                    <div
                      className="flex items-center justify-between border-t pt-2.5"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <span
                        className="font-heading text-base font-extrabold"
                        style={resolveElementTextStyle(theme, "prices", previewAccentOnSurface)}
                      >
                        $50.00
                      </span>
                      <span
                        className="inline-flex items-center rounded-[7px] px-3 py-1.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: theme.primaryColor,
                          color: primaryBtnText,
                          ...resolveElementTextStyle(theme, "buttons", primaryBtnText),
                        }}
                      >
                        Select →
                      </span>
                    </div>
                  </div>
                </div>

                {/* Preview Operating Hours, Instructions & FAQs */}
                <div
                  className="rounded-[10px] border p-3 space-y-1.5"
                  style={{
                    backgroundColor: theme.surfaceColor,
                    borderColor: theme.borderColor,
                  }}
                >
                  <p
                    className="flex items-center gap-1.5 text-xs font-bold"
                    style={resolveElementTextStyle(theme, "operatingHours", theme.textColor)}
                  >
                    <CalendarIcon
                      className="h-3.5 w-3.5"
                      style={{ color: theme.accentColor }}
                    />
                    Operating Hours
                  </p>
                  <div
                    className="flex justify-between text-[11px]"
                    style={resolveElementTextStyle(
                      theme,
                      "operatingHours",
                      theme.mutedTextColor
                    )}
                  >
                    <span>Mon – Fri</span>
                    <span>09:00 – 17:00</span>
                  </div>
                </div>

                {instructions && (
                  <div
                    className="rounded-[10px] border p-3 text-[11px]"
                    style={{
                      backgroundColor: theme.surfaceColor,
                      borderColor: theme.borderColor,
                      ...resolveElementTextStyle(
                        theme,
                        "bookingInstructions",
                        theme.mutedTextColor
                      ),
                    }}
                  >
                    <strong style={{ color: theme.textColor }}>Instructions:</strong>{" "}
                    {instructions}
                  </div>
                )}

                {gallery.filter((g) => g.url.trim()).length > 0 && (
                  <div
                    className="rounded-[10px] border p-3"
                    style={{
                      backgroundColor: theme.surfaceColor,
                      borderColor: theme.borderColor,
                    }}
                  >
                    <BookingGallerySection
                      items={gallery}
                      businessName={business.name}
                      theme={theme}
                      compactPreview
                    />
                  </div>
                )}

                {faqs.filter((f) => f.question.trim()).length > 0 && (
                  <div
                    className="rounded-[10px] border p-3 text-[11px] space-y-1"
                    style={{
                      backgroundColor: theme.surfaceColor,
                      borderColor: theme.borderColor,
                      ...resolveElementTextStyle(theme, "faqs", theme.mutedTextColor),
                    }}
                  >
                    <p className="font-bold" style={{ color: theme.textColor }}>
                      {faqs.find((f) => f.question.trim())?.question}
                    </p>
                    <p>{faqs.find((f) => f.question.trim())?.answer}</p>
                  </div>
                )}

                <p
                  className="pt-1 text-center text-[10px]"
                  style={resolveElementTextStyle(
                    theme,
                    "footerText",
                    theme.mutedTextColor
                  )}
                >
                  Powered by <strong>booq</strong>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
