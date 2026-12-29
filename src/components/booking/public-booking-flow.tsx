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

  return (
    <div className="min-h-screen bg-[#F7F9F6]">
      {/* Business Header Banner */}
      <header
        className="relative overflow-hidden border-b border-[#E3E9E1] text-white"
        style={{ backgroundColor: business.brand_accent_color || "#245C35" }}
      >
        {business.cover_url && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={business.cover_url}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/25 to-transparent" />
          </>
        )}
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              {business.logo_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={business.logo_url}
                  alt={business.name}
                  className="h-14 w-14 shrink-0 rounded-[12px] border border-white/20 bg-white object-cover p-1 shadow-xs"
                />
              )}
              <div className="min-w-0">
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#EAF2E6]">
                {websiteConfig?.hero?.badge || business.category}
              </span>
              <h1 className="mt-2 font-heading text-2xl font-extrabold sm:text-3xl">
                {websiteConfig?.hero?.headline || business.name}
              </h1>
              {(websiteConfig?.hero?.subheadline || business.description) && (
                <p className="mt-1.5 max-w-2xl text-sm text-white/85">
                  {websiteConfig?.hero?.subheadline || business.description}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-white/80">
                {business.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {business.address}
                  </span>
                )}
                {business.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> {business.phone}
                  </span>
                )}
                {business.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {business.email}
                  </span>
                )}
              </div>
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/90 hover:bg-white/20"
            >
              <span>Powered by</span>
              <strong className="font-heading">booq</strong>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Booking Wizard Column */}
          <div className="lg:col-span-2">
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
                  className="mb-6 rounded-[14px] border border-[#E3E9E1] bg-white px-3 py-4 sm:px-6 shadow-xs"
                >
                  <div className="relative">
                    {/* Background Track Line */}
                    <div
                      className="pointer-events-none absolute top-3.5 sm:top-4 left-[10%] right-[10%] h-[2px] rounded-full bg-[#E3E9E1]"
                      aria-hidden="true"
                    >
                      {/* Animated Active Progress Line */}
                      <div
                        className="h-full rounded-full bg-[#78B957] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <ol className="relative z-10 grid grid-cols-5 gap-1" style={{ gridTemplateColumns: `repeat(${bookingSteps.length}, minmax(0, 1fr))` }}>
                      {bookingSteps.map((s, idx) => {
                        const isCompleted = idx < currentIdx;
                        const isCurrent = idx === currentIdx;
                        return (
                          <li key={s.id} className="flex flex-col items-center text-center">
                            <button
                              type="button"
                              disabled={!isCompleted}
                              onClick={() => isCompleted && setStep(s.id)}
                              aria-current={isCurrent ? "step" : undefined}
                              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                                isCurrent
                                  ? "bg-[#245C35] text-white ring-4 ring-[#EAF2E6] shadow-xs"
                                  : isCompleted
                                  ? "bg-[#78B957] text-white hover:bg-[#245C35] cursor-pointer"
                                  : "border-2 border-[#E3E9E1] bg-white text-[#69766B]"
                              } ${!isCompleted ? "cursor-default" : ""}`}
                            >
                              {isCompleted ? (
                                <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.75]" />
                              ) : (
                                <span>{idx + 1}</span>
                              )}
                            </button>
                            <span
                              className={`mt-2 text-[10px] sm:text-xs leading-tight transition-colors duration-200 ${
                                isCurrent
                                  ? "font-bold text-[#17251B]"
                                  : isCompleted
                                  ? "font-semibold text-[#245C35]"
                                  : "font-medium text-[#69766B]"
                              }`}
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

            <Card>
              <CardContent className="p-6">
                {/* STEP 1: Choose Service */}
                {step === 1 && (
                  <div className="space-y-5">
                    <h2 className="font-heading text-xl font-bold text-[#17251B]">
                      Select a service
                    </h2>

                    {services.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[#69766B]">
                        No services are currently available for online booking.
                      </p>
                    ) : (() => {
                      const hasMultiple = services.length > 1;

                      const renderCardInner = (svc: any, isActive: boolean) => (
                        <>
                          {svc.image_url && (
                            <div className="aspect-video w-full overflow-hidden bg-[#F7F9F6] border-b border-[#E3E9E1]">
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
                              <h3 className="font-heading text-base sm:text-lg font-bold text-[#17251B] leading-snug break-words">
                                {svc.name}
                              </h3>
                              {svc.description && (
                                <p className="text-xs sm:text-sm leading-relaxed text-[#69766B] line-clamp-3">
                                  {svc.description}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#69766B]">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4EE] px-2.5 py-1 font-medium text-[#17251B]">
                                <Clock className="h-3.5 w-3.5 text-[#245C35]" />
                                {formatServiceDuration(svc)}
                              </span>
                              <span className="inline-flex items-center rounded-full bg-[#F7F9F6] border border-[#E3E9E1] px-2.5 py-1 capitalize">
                                {String(svc.service_type).replace("_", " ")}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-3 border-t border-[#E3E9E1] pt-3">
                              <p className="font-heading text-lg sm:text-xl font-extrabold text-[#245C35]">
                                {formatCurrency(svc.price_cents, svc.currency)}
                              </p>
                              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#78B957] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors group-hover:bg-[#659F49]">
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
                              className="group mx-auto w-full max-w-[336px] overflow-hidden rounded-[14px] border-2 border-[#78B957] bg-white text-left shadow-[0_14px_34px_-10px_rgba(36,92,53,0.2),0_0_0_3px_rgba(120,185,87,0.12)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-10px_rgba(36,92,53,0.26),0_0_0_4px_rgba(120,185,87,0.18)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#78B957]"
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
                                  }}
                                  className={`group absolute top-1/2 left-1/2 w-[92%] max-w-[336px] sm:w-[336px] overflow-hidden rounded-[14px] bg-white text-left transition-[transform,opacity,box-shadow,border-color] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#78B957] ${
                                    isActive
                                      ? "z-20 opacity-100 border-2 border-[#78B957] shadow-[0_14px_34px_-10px_rgba(36,92,53,0.22),0_0_0_3px_rgba(120,185,87,0.12)] hover:shadow-[0_18px_40px_-10px_rgba(36,92,53,0.28),0_0_0_4px_rgba(120,185,87,0.18)] cursor-pointer"
                                      : isNeighbor
                                      ? "z-10 opacity-0 pointer-events-none sm:opacity-40 sm:pointer-events-auto sm:hover:opacity-65 border border-[#E3E9E1] shadow-xs cursor-pointer"
                                      : "z-0 opacity-0 pointer-events-none border border-[#E3E9E1]"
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
                              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E3E9E1] bg-white text-[#17251B] shadow-xs transition-all duration-200 hover:border-[#78B957] hover:bg-[#F7F9F6] hover:text-[#245C35] active:scale-95 cursor-pointer"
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
                                  className={`h-2 rounded-full transition-all duration-250 cursor-pointer ${
                                    idx === safeActiveIdx
                                      ? "w-6 bg-[#245C35]"
                                      : "w-2 bg-[#E3E9E1] hover:bg-[#A9D48F]"
                                  }`}
                                />
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={goToNextService}
                              aria-label="Next service"
                              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E3E9E1] bg-white text-[#17251B] shadow-xs transition-all duration-200 hover:border-[#78B957] hover:bg-[#F7F9F6] hover:text-[#245C35] active:scale-95 cursor-pointer"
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
                      <h2 className="font-heading text-xl font-bold text-[#17251B]">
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
                        className="flex items-center gap-3 rounded-[12px] border border-[#A9D48F] bg-[#EAF2E6]/60 p-4 text-left hover:bg-[#EAF2E6] cursor-pointer"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#245C35] text-white">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-heading text-sm font-bold text-[#17251B]">
                            Any Available Specialist
                          </p>
                          <p className="text-xs text-[#69766B]">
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
                          className="flex items-center gap-3 rounded-[12px] border border-[#E3E9E1] bg-white p-4 text-left hover:border-[#78B957] hover:bg-[#F7F9F6] cursor-pointer"
                        >
                          {st.avatar_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={st.avatar_url}
                              alt={st.full_name}
                              className="h-11 w-11 shrink-0 rounded-full border border-[#E3E9E1] object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#245C35] font-heading font-bold text-white">
                              {st.full_name[0]?.toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-heading text-sm font-bold text-[#17251B]">
                              {st.full_name}
                            </p>
                            <p className="truncate text-xs text-[#69766B]">{st.job_title}</p>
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
                        <h2 className="font-heading text-xl font-bold text-[#17251B]">
                          Pick a date &amp; time
                        </h2>
                        <p className="text-xs text-[#69766B]">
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
                            className={`flex min-w-[68px] flex-col items-center rounded-[10px] border px-3 py-2.5 text-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? "border-[#245C35] bg-[#245C35] text-white"
                                : "border-[#E3E9E1] bg-white text-[#17251B] hover:border-[#78B957]"
                            }`}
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
                    <div className="flex items-center gap-3">
                      <Label className="mb-0 whitespace-nowrap">Or jump to date:</Label>
                      <Input
                        type="date"
                        className="h-9 max-w-[180px]"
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
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {slots.map((slot) => {
                            const active = selectedSlot?.startIso === slot.startIso;
                            return (
                              <button
                                key={slot.startIso}
                                type="button"
                                onClick={() => setSelectedSlot(slot)}
                                className={`rounded-[9px] border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? "border-[#245C35] bg-[#78B957] text-white"
                                    : "border-[#E3E9E1] bg-white text-[#17251B] hover:border-[#78B957] hover:bg-[#EAF2E6]/50"
                                }`}
                              >
                                {slot.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end border-t border-[#E3E9E1] pt-4">
                      <Button
                        disabled={!selectedSlot}
                        onClick={() => setStep(5)}
                        size="lg"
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
                      <h2 className="font-heading text-xl font-bold text-[#17251B]">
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

                    <div className="flex justify-end border-t border-[#E3E9E1] pt-4">
                      <Button
                        size="lg"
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
                    <p className="text-sm text-[#69766B]">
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
                      <h2 className="font-heading text-xl font-bold text-[#17251B]">
                        Review &amp; Confirm
                      </h2>
                      <Button variant="ghost" size="sm" onClick={() => setStep(5)}>
                        <ArrowLeft className="h-4 w-4" /> Edit Info
                      </Button>
                    </div>

                    <div className="rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6] p-5 space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#69766B]">Service</span>
                        <span className="font-semibold text-[#17251B]">
                          {selectedService.name} ({formatServiceDuration(selectedService)})
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#69766B]">Specialist</span>
                        <span className="font-semibold text-[#17251B]">
                          {chosenStaff ? chosenStaff.full_name : "Any Available"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#69766B]">Date &amp; Time</span>
                        <span className="font-semibold text-[#17251B]">
                          {selectedDate} at {selectedSlot.label}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#69766B]">Customer</span>
                        <span className="font-semibold text-[#17251B]">
                          {fullName} ({email})
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-[#E3E9E1] pt-3">
                        <span className="font-semibold text-[#17251B]">Total</span>
                        <span className="font-heading text-lg font-extrabold text-[#245C35]">
                          {formatCurrency(selectedService.price_cents, selectedService.currency)}
                        </span>
                      </div>
                    </div>

                    {settings?.cancellation_policy && (
                      <p className="text-xs text-[#69766B]">
                        <strong>Policy:</strong> {settings.cancellation_policy}
                      </p>
                    )}

                    <Button
                      size="lg"
                      className="w-full"
                      disabled={submitting}
                      onClick={handleConfirmBooking}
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
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF2E6] text-[#245C35]">
                      <CheckCircle2 className="h-8 w-8" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#78B957]">
                        Reference: {confirmation.reference}
                      </p>
                      <h2 className="mt-1 font-heading text-2xl font-extrabold text-[#17251B]">
                        {confirmation.status === "pending"
                          ? "Booking Request Received"
                          : "Your Booking is Confirmed!"}
                      </h2>
                      <p className="mt-1 text-sm text-[#69766B]">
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
                        <Button variant="forest">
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
            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="font-heading text-sm font-bold text-[#17251B] flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-[#245C35]" /> Operating Hours
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {DAY_NAMES.map((day, i) => {
                    const row = hours.find((h) => h.day_of_week === i);
                    return (
                      <li key={day} className="flex justify-between text-[#69766B]">
                        <span className="font-medium text-[#17251B]">{day}</span>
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
              <Card>
                <CardContent className="p-5 space-y-2">
                  <h3 className="font-heading text-sm font-bold text-[#17251B]">
                    Booking Instructions
                  </h3>
                  <p className="text-xs leading-relaxed text-[#69766B]">
                    {settings.booking_instructions}
                  </p>
                </CardContent>
              </Card>
            )}

            {faqs.length > 0 && (
              <Card>
                <CardContent className="p-5 space-y-3">
                  <h3 className="font-heading text-sm font-bold text-[#17251B]">
                    Frequently Asked Questions
                  </h3>
                  {faqs.map((f, idx) => (
                    <div key={idx} className="text-xs">
                      <p className="font-semibold text-[#17251B]">{f.question}</p>
                      <p className="mt-0.5 text-[#69766B]">{f.answer}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <div className="flex items-center justify-center gap-2 pt-2 text-xs text-[#69766B]">
              <BooqLogo variant="mascot" size="sm" />
              <span>Secured by booq</span>
            </div>
          </div>
        </div>

        {/* AI-Generated About & Extra Sections when present */}
        {websiteConfig?.about?.body && (
          <section className="mt-10 booq-card p-6 sm:p-8 space-y-4">
            <h2 className="font-heading text-xl font-bold text-[#17251B]">
              {websiteConfig.about.title || `About ${business.name}`}
            </h2>
            <p className="text-sm leading-relaxed text-[#69766B]">
              {websiteConfig.about.body}
            </p>
            {Array.isArray(websiteConfig.about.highlights) &&
              websiteConfig.about.highlights.length > 0 && (
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                  {websiteConfig.about.highlights.map((hl: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-lg bg-[#EAF2E6] px-3.5 py-2.5 text-xs font-semibold text-[#245C35] min-w-0"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#78B957]" />
                      <span className="break-words">{hl}</span>
                    </div>
                  ))}
                </div>
              )}
          </section>
        )}

        {Array.isArray(websiteConfig?.testimonials) &&
          websiteConfig.testimonials.length > 0 && (
            <section className="mt-6 space-y-4">
              <h2 className="font-heading text-xl font-bold text-[#17251B]">
                What Our Clients Say
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {websiteConfig.testimonials.map((t: any, idx: number) => (
                  <div key={idx} className="booq-card p-5 space-y-3">
                    <p className="text-sm leading-relaxed text-[#69766B] break-words">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      {t.photo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={t.photo_url}
                          alt={t.author}
                          className="h-9 w-9 shrink-0 rounded-full border border-[#E3E9E1] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF2E6] font-heading text-xs font-bold text-[#245C35]">
                          {String(t.author || "C")[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#17251B]">
                          {t.author}
                        </p>
                        {t.role && (
                          <p className="truncate text-[11px] text-[#69766B]">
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

        {Array.isArray(websiteConfig?.extra_sections) &&
          websiteConfig.extra_sections.map((sec: any, idx: number) => (
            <section key={idx} className="mt-6 booq-card p-6 sm:p-8 space-y-2">
              <h2 className="font-heading text-lg font-bold text-[#17251B]">
                {sec.title}
              </h2>
              <p className="text-sm leading-relaxed text-[#69766B]">{sec.body}</p>
            </section>
          ))}
      </main>

      {/* Floating AI Receptionist Chatbot */}
      {receptionistConfig?.is_enabled && (
        <AiReceptionistWidget
          businessSlug={business.slug}
          businessName={business.name}
          primaryColor={business.brand_primary_color || "#78B957"}
          accentColor={business.brand_accent_color || "#245C35"}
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
