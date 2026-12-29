"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Clock,
  MapPin,
  Mail,
  Phone,
  Calendar as CalendarIcon,
  User,
  Check,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Sparkles,
  ExternalLink,
  Star,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { AiReceptionistWidget } from "@/components/booking/ai-receptionist-widget";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  DAY_NAMES,
  formatCurrency,
  formatServiceDuration,
  generateIcsContent,
} from "@/lib/utils";
import {
  blendHexOnBg,
  ensureReadableColor,
  getBookingThemeGoogleFontsUrl,
  getContrastText,
  hexToRgba,
  resolveBookingTheme,
  resolveElementTextStyle,
} from "@/lib/booking-theme";
import type { AvailableSlot } from "@/lib/availability";

interface PublicBookingFlowProps {
  business: any;
  settings: any;
  services: any[];
  categories: any[];
  staff: Array<{
    id: string;
    full_name: string;
    job_title: string;
    bio: string;
    avatar_url?: string | null;
  }>;
  hours: any[];
  questions: any[];
  websiteConfig?: any | null;
  receptionistConfig?: any | null;
  initialReviews?: Array<{
    id: string;
    reviewer_name: string;
    rating: number;
    comment: string;
    created_at: string;
  }>;
  ownerAvatarUrl?: string | null;
}

export function PublicBookingFlow({
  business,
  settings,
  services,
  staff,
  hours,
  questions,
  websiteConfig,
  receptionistConfig,
  initialReviews = [],
  ownerAvatarUrl = null,
}: PublicBookingFlowProps) {
  const allowStaff = settings?.allow_staff_selection ?? true;
  const [step, setStep] = useState<number>(1);
  const [selectedService, setSelectedService] = useState<any | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("any");
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  // Customer fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Submission & confirmation
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<any | null>(null);
  const [lightboxItem, setLightboxItem] = useState<{
    url: string;
    title?: string;
    caption?: string;
  } | null>(null);

  // Customer reviews & ratings
  const [reviews, setReviews] = useState(initialReviews);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewerName.trim() || !reviewComment.trim()) {
      toast.error("Please enter your name and review comment.");
      return;
    }
    setSubmittingReview(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("submit_public_review", {
        p_business_slug: business.slug,
        p_reviewer_name: reviewerName.trim(),
        p_rating: reviewRating,
        p_comment: reviewComment.trim(),
        p_reviewer_email: reviewerEmail.trim() || null,
      });
      if (error) {
        toast.error(error.message || "Unable to submit review.");
        return;
      }
      if (data) {
        setReviews((prev) => [data, ...prev]);
      }
      setReviewerName("");
      setReviewerEmail("");
      setReviewRating(5);
      setReviewComment("");
      setReviewFormOpen(false);
      toast.success("Thank you for your review!");
    } finally {
      setSubmittingReview(false);
    }
  }

  // Services carousel state (centered active card + smoothly animated side previews)
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);
  const [stageHeight, setStageHeight] = useState<number>(420);
  const activeCardRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const safeActiveIdx =
    services.length > 0 ? activeServiceIdx % services.length : 0;

  const measureActiveCard = () => {
    const el = activeCardRef.current;
    if (el && el.offsetHeight > 0) {
      setStageHeight(el.offsetHeight + 28);
    }
  };

  useEffect(() => {
    if (step !== 1 || services.length <= 1) return;
    const el = activeCardRef.current;
    if (!el) return;
    measureActiveCard();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureActiveCard());
    ro.observe(el);
    return () => ro.disconnect();
  }, [step, safeActiveIdx, services.length]);

  function goToPrevService() {
    if (services.length <= 1) return;
    setActiveServiceIdx((prev) => (prev - 1 + services.length) % services.length);
  }

  function goToNextService() {
    if (services.length <= 1) return;
    setActiveServiceIdx((prev) => (prev + 1) % services.length);
  }

  function selectServiceItem(svc: any) {
    setSelectedService(svc);
    setStep(allowStaff && staff.length > 0 ? 2 : 3);
  }

  // Next 21 days for quick mobile-friendly date picker
  const upcomingDates = useMemo(() => {
    const list: Array<{ dateStr: string; dayName: string; dayNum: number; month: string; isOpen: boolean }> = [];
    const today = new Date();
    for (let i = 0; i < 21; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      const dow = d.getDay();
      const hourRow = hours.find((h) => h.day_of_week === dow);
      list.push({
        dateStr,
        dayName: DAY_NAMES[dow].slice(0, 3),
        dayNum: d.getDate(),
        month: d.toLocaleDateString("en-US", { month: "short" }),
        isOpen: hourRow ? hourRow.is_open : true,
      });
    }
    return list;
  }, [hours]);

  // Fetch real availability slots whenever service, staff, or date changes on Step 3
  useEffect(() => {
    if (!selectedService || !selectedDate || step !== 3) return;
    let cancelled = false;
    async function loadSlots() {
      setLoadingSlots(true);
      try {
        const qs = new URLSearchParams({
          slug: business.slug,
          serviceId: selectedService.id,
          staffId: selectedStaffId,
          date: selectedDate,
        });
        const res = await fetch(`/api/public/availability?${qs.toString()}`);
        const data = await res.json();
        if (!cancelled) {
          const nextSlots: AvailableSlot[] = res.ok ? data.slots || [] : [];
          setSlots(nextSlots);
          setSelectedSlot((prev) =>
            prev && nextSlots.some((s) => s.startIso === prev.startIso) ? prev : null
          );
        }
      } catch {
        if (!cancelled) {
          setSlots([]);
          setSelectedSlot(null);
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }
    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [business.slug, selectedService, selectedStaffId, selectedDate, step]);

  async function handleConfirmBooking() {
    if (!selectedService || !selectedSlot) return;
    if (!fullName.trim() || !email.trim()) {
      toast.error("Please enter your full name and email address.");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const formattedAnswers = questions.map((q) => ({
        question_id: q.id,
        question_text: q.question,
        answer: answers[q.id] || "",
      }));

      const { data, error } = await supabase.rpc("create_public_booking", {
        p_business_slug: business.slug,
        p_service_id: selectedService.id,
        p_staff_id: selectedStaffId === "any" ? null : selectedStaffId,
        p_start_at: selectedSlot.startIso,
        p_customer_name: fullName.trim(),
        p_customer_email: email.trim(),
        p_customer_phone: phone.trim(),
        p_customer_notes: notes.trim(),
        p_answers: formattedAnswers,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      setConfirmation(data);
      setStep(7);
      toast.success("Booking confirmed!");
      // Trigger Google Calendar event + Gmail emails to owner & customer
      if (data?.id) {
        fetch("/api/bookings/sync-external", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: data.id,
            manageToken: data.manage_token,
          }),
        }).catch(() => {});
      }
    } finally {
      setSubmitting(false);
    }
  }

  function downloadCalendarInvite() {
    if (!confirmation) return;
    const ics = generateIcsContent({
      title: `${confirmation.service_name} — ${business.name}`,
      description: `Booking Reference: ${confirmation.reference}`,
      location: business.address || business.name,
      startIso: confirmation.start_at,
      endIso: confirmation.end_at,
      uid: confirmation.id,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `booq-${confirmation.reference}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const chosenStaff = staff.find((s) => s.id === selectedStaffId);
  const faqs: Array<{ question: string; answer: string }> = Array.isArray(settings?.faqs)
    ? settings.faqs
    : [];

  const theme = useMemo(
    () => resolveBookingTheme(business, settings),
    [business, settings]
  );
  const googleFontsUrl = useMemo(
    () => getBookingThemeGoogleFontsUrl(theme),
    [theme]
  );

  const primaryBtnText = getContrastText(theme.primaryColor);
  const accentText = getContrastText(theme.accentColor);
  const effectiveSurfaceText = ensureReadableColor(
    theme.textColor,
    theme.surfaceColor
  );
  const effectiveSurfaceMuted = ensureReadableColor(
    theme.mutedTextColor,
    theme.surfaceColor,
    effectiveSurfaceText,
    3.5
  );
  const effectivePageText = ensureReadableColor(
    theme.textColor,
    theme.pageBgColor
  );
  const effectivePageMuted = ensureReadableColor(
    theme.mutedTextColor,
    theme.pageBgColor,
    effectivePageText,
    3.5
  );
  const headerBgHex = theme.enableHeaderAccent
    ? theme.accentColor
    : theme.pageBgColor;
  const headerTextColor = theme.enableHeaderAccent
    ? accentText
    : effectivePageText;
  const headerMutedColor = theme.enableHeaderAccent
    ? hexToRgba(headerTextColor, 0.85)
    : effectivePageMuted;

  const tintPillBg = blendHexOnBg(theme.primaryColor, 0.14, theme.surfaceColor);
  const tintPillText = ensureReadableColor(
    theme.accentColor,
    tintPillBg,
    effectiveSurfaceText
  );
  const tintPillIcon = ensureReadableColor(
    theme.primaryColor,
    tintPillBg,
    tintPillText,
    3.0
  );
  const readableAccentOnSurface = ensureReadableColor(
    theme.accentColor,
    theme.surfaceColor,
    effectiveSurfaceText
  );
  const readablePrimaryOnSurface = ensureReadableColor(
    theme.primaryColor,
    theme.surfaceColor,
    readableAccentOnSurface,
    3.2
  );
  const headerBadgeBg = theme.enableHeaderAccent
    ? blendHexOnBg(headerTextColor, 0.16, headerBgHex)
    : blendHexOnBg(theme.primaryColor, 0.16, headerBgHex);
  const headerBadgeText = theme.enableHeaderAccent
    ? headerTextColor
    : ensureReadableColor(theme.accentColor, headerBadgeBg, effectivePageText);

  const headingStyle = resolveElementTextStyle(
    theme,
    "headings",
    effectiveSurfaceText
  );
  const heroHeadingStyle = resolveElementTextStyle(
    theme,
    "headings",
    headerTextColor
  );
  const serviceNameStyle = resolveElementTextStyle(
    theme,
    "serviceNames",
    effectiveSurfaceText
  );
  const descStyle = resolveElementTextStyle(
    theme,
    "descriptions",
    effectiveSurfaceMuted
  );
  const heroDescStyle = resolveElementTextStyle(
    theme,
    "descriptions",
    headerMutedColor
  );
  const priceStyle = resolveElementTextStyle(
    theme,
    "prices",
    readableAccentOnSurface
  );
  const buttonTextStyle = resolveElementTextStyle(
    theme,
    "buttons",
    primaryBtnText
  );
  const hoursStyle = resolveElementTextStyle(
    theme,
    "operatingHours",
    effectiveSurfaceMuted
  );
  const hoursTitleStyle = resolveElementTextStyle(
    theme,
    "operatingHours",
    effectiveSurfaceText
  );
  const instructionsStyle = resolveElementTextStyle(
    theme,
    "bookingInstructions",
    effectiveSurfaceMuted
  );
  const faqStyle = resolveElementTextStyle(theme, "faqs", effectiveSurfaceMuted);
  const faqTitleStyle = resolveElementTextStyle(
    theme,
    "faqs",
    effectiveSurfaceText
  );
  const footerStyle = resolveElementTextStyle(
    theme,
    "footerText",
    effectivePageMuted
  );

  const cardSurfaceStyle = {
    backgroundColor: theme.surfaceColor,
    borderColor: theme.borderColor,
    color: effectiveSurfaceText,
  };

  return (
    <div
      className="min-h-screen transition-colors duration-200"
      style={{ backgroundColor: theme.pageBgColor, color: theme.textColor }}
    >
      {googleFontsUrl && (
        // eslint-disable-next-line @next/next/no-page-custom-font
        <link rel="stylesheet" href={googleFontsUrl} />
      )}

      {/* Business Header Banner */}
      <header
        className="relative overflow-hidden border-b transition-colors duration-200"
        style={{
          backgroundColor: theme.enableHeaderAccent
            ? theme.accentColor
            : "transparent",
          borderColor: theme.borderColor,
          color: headerTextColor,
        }}
      >
        {!theme.enableHeaderAccent && business.cover_url && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={business.cover_url}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="relative z-10 mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-8">
          <div
            className={
              !theme.enableHeaderAccent && business.cover_url
                ? "flex flex-col justify-between gap-3.5 sm:flex-row sm:items-start rounded-[14px] border p-3.5 sm:p-5 backdrop-blur-md shadow-sm"
                : "flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center"
            }
            style={
              !theme.enableHeaderAccent && business.cover_url
                ? {
                    backgroundColor: hexToRgba(theme.surfaceColor, 0.76),
                    borderColor: hexToRgba("#FFFFFF", 0.55),
                  }
                : undefined
            }
          >
            <div
              className={
                business.logo_url
                  ? "grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-2 sm:gap-x-4 sm:gap-y-1.5 min-w-0 flex-1"
                  : "min-w-0 flex-1"
              }
            >
              {business.logo_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={business.logo_url}
                  alt={business.name}
                  className="col-start-1 row-start-1 sm:row-span-2 h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-[12px] border bg-white object-cover p-1 shadow-xs"
                  style={{
                    borderColor: theme.enableHeaderAccent
                      ? "rgba(255,255,255,0.25)"
                      : theme.borderColor,
                  }}
                />
              )}
              <h1
                className={`${
                  business.logo_url
                    ? "col-start-2 row-start-1 self-center sm:self-start"
                    : ""
                } min-w-0 font-heading text-xl font-extrabold leading-tight sm:text-3xl break-words`}
                style={heroHeadingStyle}
              >
                {websiteConfig?.hero?.headline || business.name}
              </h1>
              <div
                className={
                  business.logo_url
                    ? "col-span-2 sm:col-span-1 sm:col-start-2 min-w-0"
                    : "min-w-0"
                }
              >
                {(websiteConfig?.hero?.subheadline || business.description) && (
                  <p
                    className="mt-0.5 max-w-2xl text-sm"
                    style={heroDescStyle}
                  >
                    {websiteConfig?.hero?.subheadline || business.description}
                  </p>
                )}
                <div
                  className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs"
                  style={{ color: headerMutedColor }}
                >
                  {business.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {business.address}
                    </span>
                  )}
                  {business.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 shrink-0" /> {business.phone}
                    </span>
                  )}
                  {business.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5 shrink-0" /> {business.email}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-xs transition-opacity hover:opacity-90"
              style={{
                backgroundColor: theme.enableHeaderAccent
                  ? hexToRgba(headerTextColor, 0.14)
                  : theme.surfaceColor,
                border: theme.enableHeaderAccent
                  ? "none"
                  : `1px solid ${theme.borderColor}`,
                ...resolveElementTextStyle(
                  theme,
                  "footerText",
                  headerTextColor
                ),
              }}
            >
              <span>Powered by</span>
              <strong className="font-heading">booq</strong>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-8">
        <div className="grid gap-6 sm:gap-8 lg:grid-cols-3">
          {/* Booking Wizard Column */}
          <div className="min-w-0 lg:col-span-2">
            {/* Modern Numbered Step-by-Step Booking Progress Stepper */}
            {step < 7 && (() => {
              const bookingSteps = [
                { id: 1, label: "Service", shortLabel: "Service" },
                ...(allowStaff && staff.length > 0
                  ? [{ id: 2, label: "Staff", shortLabel: "Staff" }]
                  : []),
                { id: 3, label: "Date & Time", shortLabel: "Time" },
                { id: 5, label: "Your Info", shortLabel: "Info" },
                { id: 6, label: "Review", shortLabel: "Review" },
              ];
              const currentIdx = Math.max(
                0,
                bookingSteps.findIndex((s) => s.id === step)
              );
              const progressPct =
                bookingSteps.length > 1
                  ? (currentIdx / (bookingSteps.length - 1)) * 100
                  : 0;

              return (
                <nav
                  aria-label="Booking progress"
                  className="mb-4 sm:mb-6 rounded-[14px] border px-2 py-3 sm:px-6 sm:py-4 shadow-xs"
                  style={cardSurfaceStyle}
                >
                  <div className="relative">
                    {/* Background Track Line */}
                    <div
                      className="pointer-events-none absolute top-3 sm:top-4 left-[10%] right-[10%] h-[2px] rounded-full"
                      style={{ backgroundColor: theme.borderColor }}
                      aria-hidden="true"
                    >
                      {/* Animated Active Progress Line */}
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: theme.primaryColor,
                        }}
                      />
                    </div>

                    <ol className="relative z-10 grid grid-cols-5 gap-0.5 sm:gap-1" style={{ gridTemplateColumns: `repeat(${bookingSteps.length}, minmax(0, 1fr))` }}>
                      {bookingSteps.map((s, idx) => {
                        const isCompleted = idx < currentIdx;
                        const isCurrent = idx === currentIdx;
                        return (
                          <li key={s.id} className="flex min-w-0 flex-col items-center text-center">
                            <button
                              type="button"
                              disabled={!isCompleted}
                              onClick={() => isCompleted && setStep(s.id)}
                              aria-current={isCurrent ? "step" : undefined}
                              style={
                                isCurrent
                                  ? {
                                      backgroundColor: theme.accentColor,
                                      color: accentText,
                                      boxShadow: `0 0 0 3px ${hexToRgba(theme.primaryColor, 0.22)}`,
                                    }
                                  : isCompleted
                                  ? {
                                      backgroundColor: theme.primaryColor,
                                      color: primaryBtnText,
                                    }
                                  : {
                                      backgroundColor: theme.surfaceColor,
                                      border: `2px solid ${theme.borderColor}`,
                                      color: theme.mutedTextColor,
                                    }
                              }
                              className={`flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-full text-[11px] sm:text-xs font-bold transition-all duration-300 ${
                                isCompleted ? "cursor-pointer hover:opacity-90" : "cursor-default"
                              }`}
                            >
                              {isCompleted ? (
                                <Check className="h-3 w-3 sm:h-4 sm:w-4 stroke-[2.75]" />
                              ) : (
                                <span>{idx + 1}</span>
                              )}
                            </button>
                            <span
                              className={`mt-1.5 sm:mt-2 max-w-full truncate px-0.5 text-[9.5px] sm:text-xs leading-tight transition-colors duration-200 ${
                                isCurrent
                                  ? "font-bold"
                                  : isCompleted
                                  ? "font-semibold"
                                  : "font-medium"
                              }`}
                              style={resolveElementTextStyle(
                                theme,
                                "progressLabels",
                                isCurrent
                                  ? effectiveSurfaceText
                                  : isCompleted
                                  ? readableAccentOnSurface
                                  : effectiveSurfaceMuted
                              )}
                            >
                              <span className="hidden sm:inline">{s.label}</span>
                              <span className="sm:hidden">{s.shortLabel}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </nav>
              );
            })()}

            <Card style={cardSurfaceStyle}>
              <CardContent className="p-4 sm:p-6">
                {/* STEP 1: Choose Service */}
                {step === 1 && (
                  <div className="space-y-5">
                    <h2
                      className="font-heading text-xl font-bold"
                      style={headingStyle}
                    >
                      Select a service
                    </h2>

                    {services.length === 0 ? (
                      <p
                        className="py-8 text-center text-sm"
                        style={descStyle}
                      >
                        No services are currently available for online booking.
                      </p>
                    ) : (() => {
                      const hasMultiple = services.length > 1;

                      const renderCardInner = (svc: any, isActive: boolean) => (
                        <>
                          {svc.image_url && (
                            <div
                              className="aspect-video w-full overflow-hidden border-b"
                              style={{
                                backgroundColor: theme.pageBgColor,
                                borderColor: theme.borderColor,
                              }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={svc.image_url}
                                alt={svc.name}
                                onLoad={isActive ? measureActiveCard : undefined}
                                className={`h-full w-full object-cover ${
                                  isActive
                                    ? "transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                                    : ""
                                }`}
                              />
                            </div>
                          )}

                          <div className="p-4 sm:p-5 space-y-3">
                            <div className="space-y-1">
                              <h3
                                className="font-heading text-base sm:text-lg font-bold leading-snug break-words"
                                style={serviceNameStyle}
                              >
                                {svc.name}
                              </h3>
                              {svc.description && (
                                <p
                                  className="text-xs sm:text-sm leading-relaxed line-clamp-3"
                                  style={descStyle}
                                >
                                  {svc.description}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium"
                                style={{
                                  backgroundColor: tintPillBg,
                                  color: tintPillText,
                                }}
                              >
                                <Clock
                                  className="h-3.5 w-3.5"
                                  style={{ color: tintPillIcon }}
                                />
                                {formatServiceDuration(svc)}
                              </span>
                              <span
                                className="inline-flex items-center rounded-full border px-2.5 py-1 capitalize"
                                style={{
                                  backgroundColor: theme.pageBgColor,
                                  borderColor: theme.borderColor,
                                  color: effectivePageMuted,
                                }}
                              >
                                {String(svc.service_type).replace("_", " ")}
                              </span>
                            </div>

                            <div
                              className="flex items-center justify-between gap-3 border-t pt-3"
                              style={{ borderColor: theme.borderColor }}
                            >
                              <p
                                className="font-heading text-lg sm:text-xl font-extrabold"
                                style={priceStyle}
                              >
                                {formatCurrency(svc.price_cents, svc.currency)}
                              </p>
                              <span
                                className="inline-flex items-center gap-1.5 rounded-[8px] px-4 py-2 text-xs sm:text-sm font-semibold transition-opacity group-hover:opacity-90"
                                style={{
                                  backgroundColor: theme.primaryColor,
                                  color: primaryBtnText,
                                  ...buttonTextStyle,
                                }}
                              >
                                Select <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </div>
                        </>
                      );

                      if (!hasMultiple) {
                        const onlySvc = services[0];
                        return (
                          <div className="py-2">
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => selectServiceItem(onlySvc)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  selectServiceItem(onlySvc);
                                }
                              }}
                              style={{
                                backgroundColor: theme.surfaceColor,
                                borderColor: theme.primaryColor,
                                boxShadow: `0 14px 34px -10px ${hexToRgba(theme.accentColor, 0.22)}, 0 0 0 3px ${hexToRgba(theme.primaryColor, 0.14)}`,
                              }}
                              className="group mx-auto w-full max-w-[336px] overflow-hidden rounded-[14px] border-2 text-left transition-all duration-300 ease-out hover:-translate-y-0.5 cursor-pointer focus:outline-none"
                            >
                              {renderCardInner(onlySvc, true)}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-4">
                          {/* Smoothly Animated Carousel Stage */}
                          <div
                            className="relative overflow-hidden transition-[height] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
                            style={{ height: `${stageHeight}px` }}
                            onTouchStart={(e) => {
                              touchStartXRef.current = e.touches[0]?.clientX ?? null;
                            }}
                            onTouchEnd={(e) => {
                              if (touchStartXRef.current === null) return;
                              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                              const diff = touchStartXRef.current - endX;
                              touchStartXRef.current = null;
                              if (Math.abs(diff) > 40) {
                                if (diff > 0) goToNextService();
                                else goToPrevService();
                              }
                            }}
                          >
                            {services.map((svc, idx) => {
                              const n = services.length;
                              let offset = idx - safeActiveIdx;
                              if (n > 2) {
                                if (offset > n / 2) offset -= n;
                                if (offset < -n / 2) offset += n;
                              }
                              const isActive = offset === 0;
                              const isLeft = offset === -1;
                              const isRight = offset === 1;
                              const isNeighbor = isLeft || isRight;

                              let translateX = 0;
                              let scale = 1;
                              if (isLeft) {
                                translateX = -255;
                                scale = 0.68;
                              } else if (isRight) {
                                translateX = 255;
                                scale = 0.68;
                              } else if (offset < -1) {
                                translateX = -350;
                                scale = 0.54;
                              } else if (offset > 1) {
                                translateX = 350;
                                scale = 0.54;
                              }

                              return (
                                <div
                                  key={svc.id}
                                  ref={isActive ? activeCardRef : undefined}
                                  role="button"
                                  tabIndex={isActive || isNeighbor ? 0 : -1}
                                  aria-hidden={!isActive && !isNeighbor}
                                  aria-label={
                                    isActive
                                      ? `Select ${svc.name}`
                                      : `Preview ${svc.name}`
                                  }
                                  onClick={() => {
                                    if (isActive) selectServiceItem(svc);
                                    else if (isLeft) goToPrevService();
                                    else if (isRight) goToNextService();
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "ArrowLeft") {
                                      e.preventDefault();
                                      goToPrevService();
                                    } else if (e.key === "ArrowRight") {
                                      e.preventDefault();
                                      goToNextService();
                                    } else if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      if (isActive) selectServiceItem(svc);
                                      else if (isLeft) goToPrevService();
                                      else if (isRight) goToNextService();
                                    }
                                  }}
                                  style={{
                                    transform: `translate(-50%, -50%) translateX(${translateX}px) scale(${scale})`,
                                    backgroundColor: theme.surfaceColor,
                                    borderColor: isActive
                                      ? theme.primaryColor
                                      : theme.borderColor,
                                    boxShadow: isActive
                                      ? `0 14px 34px -10px ${hexToRgba(theme.accentColor, 0.22)}, 0 0 0 3px ${hexToRgba(theme.primaryColor, 0.14)}`
                                      : undefined,
                                  }}
                                  className={`group absolute top-1/2 left-1/2 w-[92%] max-w-[336px] sm:w-[336px] overflow-hidden rounded-[14px] text-left transition-[transform,opacity,box-shadow,border-color] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform focus:outline-none ${
                                    isActive
                                      ? "z-20 opacity-100 border-2 cursor-pointer"
                                      : isNeighbor
                                      ? "z-10 opacity-0 pointer-events-none sm:opacity-40 sm:pointer-events-auto sm:hover:opacity-65 border shadow-xs cursor-pointer"
                                      : "z-0 opacity-0 pointer-events-none border"
                                  }`}
                                >
                                  {renderCardInner(svc, isActive)}
                                </div>
                              );
                            })}
                          </div>

                          {/* Navigation Controls Positioned Outside & Centered Underneath */}
                          <div className="flex items-center justify-center gap-4 pt-1">
                            <button
                              type="button"
                              onClick={goToPrevService}
                              aria-label="Previous service"
                              style={{
                                backgroundColor: theme.surfaceColor,
                                borderColor: theme.borderColor,
                                color: theme.textColor,
                              }}
                              className="flex h-10 w-10 items-center justify-center rounded-full border shadow-xs transition-all duration-200 hover:opacity-85 active:scale-95 cursor-pointer"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>

                            <div className="flex items-center gap-1.5">
                              {services.map((svc, idx) => (
                                <button
                                  key={svc.id}
                                  type="button"
                                  onClick={() => setActiveServiceIdx(idx)}
                                  aria-label={`View ${svc.name}`}
                                  style={{
                                    backgroundColor:
                                      idx === safeActiveIdx
                                        ? theme.accentColor
                                        : theme.borderColor,
                                  }}
                                  className={`h-2 rounded-full transition-all duration-250 cursor-pointer ${
                                    idx === safeActiveIdx ? "w-6" : "w-2"
                                  }`}
                                />
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={goToNextService}
                              aria-label="Next service"
                              style={{
                                backgroundColor: theme.surfaceColor,
                                borderColor: theme.borderColor,
                                color: theme.textColor,
                              }}
                              className="flex h-10 w-10 items-center justify-center rounded-full border shadow-xs transition-all duration-200 hover:opacity-85 active:scale-95 cursor-pointer"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* STEP 2: Choose Staff */}
                {step === 2 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                        Choose a specialist
                      </h2>
                      <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                        <ArrowLeft className="h-4 w-4" /> Services
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStaffId("any");
                          setStep(3);
                        }}
                        style={{
                          borderColor: theme.primaryColor,
                          backgroundColor: hexToRgba(theme.primaryColor, 0.14),
                        }}
                        className="flex items-center gap-3 rounded-[12px] border p-4 text-left transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-full"
                          style={{ backgroundColor: theme.accentColor, color: accentText }}
                        >
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-heading text-sm font-bold" style={{ color: theme.textColor }}>
                            Any Available Specialist
                          </p>
                          <p className="text-xs" style={descStyle}>
                            Maximum availability
                          </p>
                        </div>
                      </button>

                      {staff.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStaffId(st.id);
                            setStep(3);
                          }}
                          style={cardSurfaceStyle}
                          className="flex items-center gap-3 rounded-[12px] border p-4 text-left transition-all hover:opacity-90 cursor-pointer"
                        >
                          {st.avatar_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={st.avatar_url}
                              alt={st.full_name}
                              className="h-11 w-11 shrink-0 rounded-full border object-cover"
                              style={{ borderColor: theme.borderColor }}
                            />
                          ) : (
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-heading font-bold"
                              style={{ backgroundColor: theme.accentColor, color: accentText }}
                            >
                              {st.full_name[0]?.toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-heading text-sm font-bold" style={{ color: theme.textColor }}>
                              {st.full_name}
                            </p>
                            <p className="truncate text-xs" style={descStyle}>{st.job_title}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 3 & 4: Date & Time */}
                {step === 3 && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                          Pick a date &amp; time
                        </h2>
                        <p className="text-xs" style={descStyle}>
                          Times shown in {business.timezone}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setStep(allowStaff && staff.length > 0 ? 2 : 1)}
                      >
                        <ArrowLeft className="h-4 w-4" /> Back
                      </Button>
                    </div>

                    {/* Horizontal Date Scroller */}
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {upcomingDates.map((d) => {
                        const active = selectedDate === d.dateStr;
                        return (
                          <button
                            key={d.dateStr}
                            type="button"
                            disabled={!d.isOpen}
                            onClick={() => setSelectedDate(d.dateStr)}
                            style={
                              active
                                ? {
                                    borderColor: theme.accentColor,
                                    backgroundColor: theme.accentColor,
                                    color: accentText,
                                  }
                                : {
                                    borderColor: theme.borderColor,
                                    backgroundColor: theme.surfaceColor,
                                    color: theme.textColor,
                                  }
                            }
                            className="flex min-w-[68px] flex-col items-center rounded-[10px] border px-3 py-2.5 text-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <span className="text-[10px] font-semibold uppercase opacity-80">
                              {d.dayName}
                            </span>
                            <span className="mt-0.5 font-heading text-lg font-extrabold">
                              {d.dayNum}
                            </span>
                            <span className="text-[10px] opacity-80">{d.month}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom date input fallback */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <Label className="mb-0 whitespace-nowrap">Or jump to date:</Label>
                      <Input
                        type="date"
                        className="h-9 w-full max-w-[180px]"
                        min={new Date().toISOString().slice(0, 10)}
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                      />
                    </div>

                    {/* Available Time Slots */}
                    <div>
                      <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#69766B]">
                        Available Times
                      </p>
                      {loadingSlots ? (
                        <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#69766B]">
                          <Loader2 className="h-4 w-4 animate-spin text-[#245C35]" />
                          Checking real-time availability...
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="rounded-[10px] border border-dashed border-[#E3E9E1] bg-[#F7F9F6] py-8 text-center text-sm text-[#69766B]">
                          No available slots on this date. Please select another day.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2 sm:grid-cols-4">
                          {slots.map((slot) => {
                            const active = selectedSlot?.startIso === slot.startIso;
                            return (
                              <button
                                key={slot.startIso}
                                type="button"
                                onClick={() => setSelectedSlot(slot)}
                                style={
                                  active
                                    ? {
                                        borderColor: theme.accentColor,
                                        backgroundColor: theme.primaryColor,
                                        color: primaryBtnText,
                                      }
                                    : {
                                        borderColor: theme.borderColor,
                                        backgroundColor: theme.surfaceColor,
                                        color: theme.textColor,
                                      }
                                }
                                className="rounded-[9px] border py-2.5 text-xs font-semibold transition-colors cursor-pointer hover:opacity-90"
                              >
                                {slot.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div
                      className="flex justify-end border-t pt-4"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <Button
                        disabled={!selectedSlot}
                        onClick={() => setStep(5)}
                        size="lg"
                        style={{
                          backgroundColor: theme.primaryColor,
                          color: primaryBtnText,
                          ...buttonTextStyle,
                        }}
                      >
                        Continue to Details <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* STEP 5: Customer Information */}
                {step === 5 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                        Your Information
                      </h2>
                      <Button variant="ghost" size="sm" onClick={() => setStep(3)}>
                        <ArrowLeft className="h-4 w-4" /> Date &amp; Time
                      </Button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Label>Full Name *</Label>
                        <Input
                          required
                          placeholder="Jamie Santos"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Email Address *</Label>
                        <Input
                          type="email"
                          required
                          placeholder="jamie@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Phone Number</Label>
                        <Input
                          placeholder="+1 (555) 123-4567"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Booking Notes (optional)</Label>
                        <Textarea
                          placeholder="Any preferences, accessibility needs, or questions..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>

                      {questions.map((q) => (
                        <div key={q.id} className="sm:col-span-2">
                          <Label>
                            {q.question} {q.is_required ? "*" : ""}
                          </Label>
                          <Input
                            required={q.is_required}
                            value={answers[q.id] || ""}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                          />
                        </div>
                      ))}
                    </div>

                    <div
                      className="flex justify-end border-t pt-4"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <Button
                        size="lg"
                        style={{
                          backgroundColor: theme.primaryColor,
                          color: primaryBtnText,
                          ...buttonTextStyle,
                        }}
                        onClick={() => {
                          if (!fullName.trim() || !email.trim()) {
                            toast.error("Please enter your full name and email.");
                            return;
                          }
                          setStep(6);
                        }}
                      >
                        Review Booking <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* STEP 6: Review & Confirm */}
                {step === 6 && (!selectedService || !selectedSlot) && (
                  <div className="space-y-4 py-6 text-center">
                    <p className="text-sm" style={descStyle}>
                      Your selected time slot is missing. Please pick a date and time to continue.
                    </p>
                    <Button variant="outline" onClick={() => setStep(3)}>
                      <ArrowLeft className="h-4 w-4" /> Choose Date &amp; Time
                    </Button>
                  </div>
                )}

                {step === 6 && selectedService && selectedSlot && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                        Review &amp; Confirm
                      </h2>
                      <Button variant="ghost" size="sm" onClick={() => setStep(5)}>
                        <ArrowLeft className="h-4 w-4" /> Edit Info
                      </Button>
                    </div>

                    <div
                      className="rounded-[12px] border p-4 sm:p-5 space-y-3 text-xs sm:text-sm"
                      style={{
                        backgroundColor: theme.pageBgColor,
                        borderColor: theme.borderColor,
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="shrink-0" style={{ color: theme.mutedTextColor }}>Service</span>
                        <span className="font-semibold text-right break-words" style={serviceNameStyle}>
                          {selectedService.name} ({formatServiceDuration(selectedService)})
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="shrink-0" style={{ color: theme.mutedTextColor }}>Specialist</span>
                        <span className="font-semibold text-right break-words" style={{ color: theme.textColor }}>
                          {chosenStaff ? chosenStaff.full_name : "Any Available"}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="shrink-0" style={{ color: theme.mutedTextColor }}>Date &amp; Time</span>
                        <span className="font-semibold text-right break-words" style={{ color: theme.textColor }}>
                          {selectedDate} at {selectedSlot.label}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="shrink-0" style={{ color: theme.mutedTextColor }}>Customer</span>
                        <span className="font-semibold text-right break-all sm:break-words" style={{ color: theme.textColor }}>
                          {fullName} ({email})
                        </span>
                      </div>
                      <div
                        className="flex justify-between border-t pt-3"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <span className="font-semibold" style={{ color: theme.textColor }}>Total</span>
                        <span className="font-heading text-lg font-extrabold" style={priceStyle}>
                          {formatCurrency(selectedService.price_cents, selectedService.currency)}
                        </span>
                      </div>
                    </div>

                    {settings?.cancellation_policy && (
                      <p className="text-xs" style={descStyle}>
                        <strong>Policy:</strong> {settings.cancellation_policy}
                      </p>
                    )}

                    <Button
                      size="lg"
                      className="w-full"
                      disabled={submitting}
                      onClick={handleConfirmBooking}
                      style={{
                        backgroundColor: theme.primaryColor,
                        color: primaryBtnText,
                        ...buttonTextStyle,
                      }}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Confirming...
                        </>
                      ) : (
                        "Confirm Booking"
                      )}
                    </Button>
                  </div>
                )}

                {/* STEP 7: Confirmation */}
                {step === 7 && confirmation && (
                  <div className="space-y-5 py-4 text-center">
                    <div
                      className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: tintPillBg,
                        color: tintPillText,
                      }}
                    >
                      <CheckCircle2 className="h-8 w-8" />
                    </div>
                    <div>
                      <p
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: readablePrimaryOnSurface }}
                      >
                        Reference: {confirmation.reference}
                      </p>
                      <h2 className="mt-1 font-heading text-2xl font-extrabold" style={headingStyle}>
                        {confirmation.status === "pending"
                          ? "Booking Request Received"
                          : "Your Booking is Confirmed!"}
                      </h2>
                      <p className="mt-1 text-sm" style={descStyle}>
                        {confirmation.service_name} with {business.name} on{" "}
                        <strong>
                          {new Date(confirmation.start_at).toLocaleString()}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-3 pt-2">
                      <Button variant="outline" onClick={downloadCalendarInvite}>
                        <Download className="h-4 w-4" /> Add to Calendar (.ics)
                      </Button>
                      <Link href={`/book/manage/${confirmation.manage_token}`}>
                        <Button
                          style={{
                            backgroundColor: theme.accentColor,
                            color: accentText,
                            ...buttonTextStyle,
                          }}
                        >
                          Manage / Reschedule Booking <ExternalLink className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Sidebar: Business Summary, Hours, Policies, FAQs */}
          <div className="space-y-4">
            <Card style={cardSurfaceStyle}>
              <CardContent className="p-5 space-y-3">
                <h3
                  className="font-heading text-sm font-bold flex items-center gap-2"
                  style={hoursTitleStyle}
                >
                  <CalendarIcon className="h-4 w-4" style={{ color: readableAccentOnSurface }} /> Operating Hours
                </h3>
                <ul className="space-y-1.5 text-xs" style={hoursStyle}>
                  {DAY_NAMES.map((day, i) => {
                    const row = hours.find((h) => h.day_of_week === i);
                    return (
                      <li key={day} className="flex justify-between">
                        <span className="font-medium" style={{ color: hoursTitleStyle.color || theme.textColor }}>
                          {day}
                        </span>
                        <span>
                          {row && row.is_open
                            ? `${String(row.open_time).slice(0, 5)} – ${String(row.close_time).slice(0, 5)}`
                            : "Closed"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>

            {settings?.booking_instructions && (
              <Card style={cardSurfaceStyle}>
                <CardContent className="p-5 space-y-2">
                  <h3 className="font-heading text-sm font-bold" style={headingStyle}>
                    Booking Instructions
                  </h3>
                  <p className="text-xs leading-relaxed" style={instructionsStyle}>
                    {settings.booking_instructions}
                  </p>
                </CardContent>
              </Card>
            )}

            {faqs.length > 0 && (
              <Card style={cardSurfaceStyle}>
                <CardContent className="p-5 space-y-3">
                  <h3 className="font-heading text-sm font-bold" style={headingStyle}>
                    Frequently Asked Questions
                  </h3>
                  {faqs.map((f, idx) => (
                    <div key={idx} className="text-xs">
                      <p className="font-semibold" style={faqTitleStyle}>{f.question}</p>
                      <p className="mt-0.5" style={faqStyle}>{f.answer}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <div
              className="flex items-center justify-center gap-2 pt-2 text-xs"
              style={footerStyle}
            >
              <BooqLogo variant="mascot" size="sm" />
              <span>Secured by booq</span>
            </div>
          </div>
        </div>

        {/* AI-Generated About & Extra Sections when present */}
        {websiteConfig?.about?.body && (
          <section
            className="mt-10 rounded-[14px] border p-6 sm:p-8 space-y-4 shadow-xs"
            style={cardSurfaceStyle}
          >
            <h2 className="font-heading text-xl font-bold" style={headingStyle}>
              {websiteConfig.about.title || `About ${business.name}`}
            </h2>
            <p className="text-sm leading-relaxed" style={descStyle}>
              {websiteConfig.about.body}
            </p>
            {Array.isArray(websiteConfig.about.highlights) &&
              websiteConfig.about.highlights.length > 0 && (
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                  {websiteConfig.about.highlights.map((hl: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold min-w-0"
                      style={{
                        backgroundColor: tintPillBg,
                        color: tintPillText,
                      }}
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: tintPillIcon }}
                      />
                      <span className="break-words">{hl}</span>
                    </div>
                  ))}
                </div>
              )}
          </section>
        )}

        {/* Photo Gallery Section */}
        {Array.isArray(websiteConfig?.gallery) &&
          websiteConfig.gallery.filter((g: any) => g?.url).length > 0 && (
            <section className="mt-8 space-y-4">
              <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                Gallery
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {websiteConfig.gallery
                  .filter((g: any) => g?.url)
                  .map((item: any, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className="group overflow-hidden rounded-[14px] border text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
                      style={cardSurfaceStyle}
                    >
                      <div
                        className="aspect-video w-full overflow-hidden"
                        style={{ backgroundColor: theme.pageBgColor }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.title || `${business.name} gallery ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      {(item.title || item.caption) && (
                        <div className="p-3.5 space-y-1">
                          {item.title && (
                            <p
                              className="font-heading text-sm font-bold leading-snug"
                              style={serviceNameStyle}
                            >
                              {item.title}
                            </p>
                          )}
                          {item.caption && (
                            <p className="text-xs leading-relaxed" style={descStyle}>
                              {item.caption}
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  ))}
              </div>
            </section>
          )}

        {Array.isArray(websiteConfig?.testimonials) &&
          websiteConfig.testimonials.length > 0 && (
            <section className="mt-6 space-y-4">
              <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                What Our Clients Say
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {websiteConfig.testimonials.map((t: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-[14px] border p-5 space-y-3 shadow-xs"
                    style={cardSurfaceStyle}
                  >
                    <p className="text-sm leading-relaxed break-words" style={descStyle}>
                      &ldquo;{t.quote}&rdquo;
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      {t.photo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={t.photo_url}
                          alt={t.author}
                          className="h-9 w-9 shrink-0 rounded-full border object-cover"
                          style={{ borderColor: theme.borderColor }}
                        />
                      ) : (
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-xs font-bold"
                          style={{
                            backgroundColor: tintPillBg,
                            color: tintPillText,
                          }}
                        >
                          {String(t.author || "C")[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold" style={{ color: theme.textColor }}>
                          {t.author}
                        </p>
                        {t.role && (
                          <p className="truncate text-[11px]" style={{ color: theme.mutedTextColor }}>
                            {t.role}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        {/* Customer Ratings & Reviews */}
        <section className="mt-8 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-heading text-xl font-bold" style={headingStyle}>
                Customer Reviews
              </h2>
              {avgRating ? (
                <div className="mt-1 flex items-center gap-2 text-xs" style={descStyle}>
                  <span className="inline-flex items-center gap-1 font-bold" style={{ color: effectivePageText }}>
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {avgRating}
                  </span>
                  <span>
                    ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                  </span>
                </div>
              ) : (
                <p className="mt-0.5 text-xs" style={descStyle}>
                  Be the first to share your experience with {business.name}.
                </p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setReviewFormOpen((v) => !v)}
              style={{
                backgroundColor: theme.primaryColor,
                color: primaryBtnText,
                ...buttonTextStyle,
              }}
            >
              <Star className="h-3.5 w-3.5" />
              {reviewFormOpen ? "Close Review Form" : "Write a Review"}
            </Button>
          </div>

          {reviewFormOpen && (
            <form
              onSubmit={handleSubmitReview}
              className="rounded-[14px] border p-5 space-y-4 shadow-xs"
              style={cardSurfaceStyle}
            >
              <div>
                <Label>Your Rating *</Label>
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = star <= (hoverRating || reviewRating);
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className="p-0.5 transition-transform hover:scale-110 cursor-pointer"
                      >
                        <Star
                          className={`h-6 w-6 ${
                            filled
                              ? "fill-amber-400 text-amber-400"
                              : "text-[#CBD5CE]"
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-semibold" style={descStyle}>
                    {reviewRating} / 5
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Your Name *</Label>
                  <Input
                    required
                    maxLength={120}
                    placeholder="Jamie Santos"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Email (optional, kept private)</Label>
                  <Input
                    type="email"
                    placeholder="jamie@example.com"
                    value={reviewerEmail}
                    onChange={(e) => setReviewerEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label>Your Comment *</Label>
                <Textarea
                  required
                  maxLength={1500}
                  placeholder={`Tell others about your experience with ${business.name}...`}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReviewFormOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submittingReview}
                  style={{
                    backgroundColor: theme.primaryColor,
                    color: primaryBtnText,
                    ...buttonTextStyle,
                  }}
                >
                  {submittingReview ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Submitting...
                    </>
                  ) : (
                    "Submit Review"
                  )}
                </Button>
              </div>
            </form>
          )}

          {reviews.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-[14px] border p-5 space-y-3 shadow-xs"
                  style={cardSurfaceStyle}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-[#E3E9E1]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px]" style={descStyle}>
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed break-words" style={descStyle}>
                    {rev.comment}
                  </p>
                  <div className="flex items-center gap-2.5 pt-1">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-heading text-xs font-bold"
                      style={{
                        backgroundColor: tintPillBg,
                        color: tintPillText,
                      }}
                    >
                      {String(rev.reviewer_name || "G")[0]?.toUpperCase()}
                    </div>
                    <p
                      className="truncate text-xs font-bold"
                      style={{ color: effectiveSurfaceText }}
                    >
                      {rev.reviewer_name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {Array.isArray(websiteConfig?.extra_sections) &&
          websiteConfig.extra_sections.map((sec: any, idx: number) => (
            <section
              key={idx}
              className="mt-6 rounded-[14px] border p-6 sm:p-8 space-y-2 shadow-xs"
              style={cardSurfaceStyle}
            >
              <h2 className="font-heading text-lg font-bold" style={headingStyle}>
                {sec.title}
              </h2>
              <p className="text-sm leading-relaxed" style={descStyle}>{sec.body}</p>
            </section>
          ))}
      </main>

      {/* Gallery Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl w-full overflow-hidden rounded-[14px] bg-white shadow-2xl"
            style={cardSurfaceStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close image preview"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxItem.url}
              alt={lightboxItem.title || business.name}
              className="max-h-[75vh] w-full object-contain bg-black"
            />
            {(lightboxItem.title || lightboxItem.caption) && (
              <div className="p-4 space-y-1">
                {lightboxItem.title && (
                  <p className="font-heading text-base font-bold" style={serviceNameStyle}>
                    {lightboxItem.title}
                  </p>
                )}
                {lightboxItem.caption && (
                  <p className="text-xs" style={descStyle}>
                    {lightboxItem.caption}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating AI Receptionist Chatbot */}
      {receptionistConfig?.is_enabled && (
        <AiReceptionistWidget
          businessSlug={business.slug}
          businessName={business.name}
          primaryColor={theme.primaryColor}
          accentColor={theme.accentColor}
          pageBgColor={theme.pageBgColor}
          avatarUrl={
            ownerAvatarUrl ||
            receptionistConfig.avatar_url ||
            business.logo_url ||
            null
          }
          receptionistName={
            receptionistConfig.receptionist_name || `${business.name} Receptionist`
          }
          welcomeMessage={
            receptionistConfig.welcome_message ||
            `Hi! Welcome to ${business.name}. I'm your virtual receptionist. How can I help you today?`
          }
          suggestedQuestions={
            Array.isArray(receptionistConfig.suggested_questions)
              ? receptionistConfig.suggested_questions
              : []
          }
        />
      )}
    </div>
  );
}
