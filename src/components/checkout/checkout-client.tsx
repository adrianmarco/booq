"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";

interface CheckoutClientProps {
  business: any;
  currentPlan: any;
  plans: any[];
  initialPlanSlug: string;
  initialCycle: "monthly" | "yearly";
  customerEmail: string;
  paddleEnvironment: "sandbox" | "production";
  paddleClientToken: string;
}

export function CheckoutClient({
  business,
  currentPlan,
  plans,
  initialPlanSlug,
  initialCycle,
  customerEmail,
  paddleEnvironment,
  paddleClientToken,
}: CheckoutClientProps) {
  const router = useRouter();
  const [planSlug, setPlanSlug] = useState(initialPlanSlug);
  const [cycle, setCycle] = useState<"monthly" | "yearly">(initialCycle);
  const [loadingFrame, setLoadingFrame] = useState(true);
  const [frameError, setFrameError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const initializedRef = useRef(false);

  const selectedPlan =
    plans.find((p) => p.slug === planSlug) || plans[0];

  const priceId =
    cycle === "yearly"
      ? selectedPlan?.paddle_price_id_yearly
      : selectedPlan?.paddle_price_id_monthly;

  const priceCents =
    cycle === "yearly"
      ? selectedPlan?.price_yearly_cents || 0
      : selectedPlan?.price_monthly_cents || 0;

  async function ensurePaddleScript(): Promise<any> {
    if (typeof window === "undefined") return null;
    const w = window as any;
    if (w.Paddle) return w.Paddle;
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector(
        'script[src="https://cdn.paddle.com/paddle/v2/paddle.js"]'
      );
      if (existing) {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () =>
          reject(new Error("Failed to load Paddle.js"))
        );
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Paddle.js"));
      document.head.appendChild(script);
    });
    return (window as any).Paddle;
  }

  useEffect(() => {
    if (completed) return;
    let cancelled = false;

    async function mountInlineCheckout() {
      if (!paddleClientToken) {
        setFrameError("Paddle checkout is not configured yet.");
        setLoadingFrame(false);
        return;
      }
      if (!priceId) {
        setFrameError(
          `No Paddle price configured for ${selectedPlan?.name || planSlug} (${cycle}).`
        );
        setLoadingFrame(false);
        return;
      }

      setLoadingFrame(true);
      setFrameError(null);

      try {
        const Paddle = await ensurePaddleScript();
        if (cancelled || !Paddle) return;

        if (!initializedRef.current) {
          if (paddleEnvironment === "sandbox") {
            Paddle.Environment.set("sandbox");
          }
          Paddle.Initialize({
            token: paddleClientToken,
            eventCallback: (evt: any) => {
              if (evt?.name === "checkout.loaded") {
                setLoadingFrame(false);
              } else if (evt?.name === "checkout.completed") {
                setCompleted(true);
                toast.success("Payment complete! Your plan is activating.");
                router.refresh();
              }
            },
          });
          initializedRef.current = true;
        }

        // Clear any previous iframe before mounting new inline checkout
        const container = document.querySelector(".booq-paddle-checkout");
        if (container) {
          container.innerHTML = "";
        }

        Paddle.Checkout.open({
          items: [{ priceId, quantity: 1 }],
          customer: customerEmail ? { email: customerEmail } : undefined,
          customData: {
            business_id: business.id,
            plan_slug: selectedPlan.slug,
            billing_cycle: cycle,
          },
          settings: {
            displayMode: "inline",
            theme: "light",
            locale: "en",
            frameTarget: "booq-paddle-checkout",
            frameInitialHeight: 540,
            frameStyle:
              "width: 100%; min-width: 312px; background-color: transparent; border: none;",
          },
        });

        // Safety fallback in case checkout.loaded already fired
        setTimeout(() => {
          if (!cancelled) setLoadingFrame(false);
        }, 1800);
      } catch (err: any) {
        if (!cancelled) {
          setFrameError(err?.message || "Unable to load checkout.");
          setLoadingFrame(false);
        }
      }
    }

    mountInlineCheckout();
    return () => {
      cancelled = true;
    };
  }, [
    business.id,
    completed,
    customerEmail,
    cycle,
    paddleClientToken,
    paddleEnvironment,
    planSlug,
    priceId,
    router,
    selectedPlan?.name,
    selectedPlan?.slug,
  ]);

  const planHighlights = [
    `Up to ${selectedPlan?.max_staff ?? 10} staff members`,
    `Up to ${selectedPlan?.max_services ?? 50} services`,
    `${selectedPlan?.max_locations ?? 1} business location(s)`,
    "AI Website Builder & Virtual Receptionist",
    "Google Calendar two-way sync & Gmail notifications",
    "Analytics, CSV reports, and priority support",
  ];

  return (
    <div className="min-h-screen bg-[#F7F9F6] text-[#17251B]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E3E9E1] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/settings?tab=subscription"
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E3E9E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#17251B] transition-colors hover:bg-[#F0F4EE]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Settings
            </Link>
            <div className="hidden sm:block h-5 w-px bg-[#E3E9E1]" />
            <div className="hidden sm:block">
              <BooqLogo variant="compact" />
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#69766B]">
            <Lock className="h-3.5 w-3.5 text-[#245C35]" />
            Secure Checkout
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        {completed ? (
          <div className="mx-auto max-w-lg rounded-[14px] border border-[#E3E9E1] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF2E6] text-[#245C35]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="font-heading text-2xl font-extrabold text-[#17251B]">
              Welcome to booq {selectedPlan?.name}!
            </h1>
            <p className="mt-2 text-sm text-[#69766B]">
              Your payment has been confirmed. Your workspace{" "}
              <span className="font-semibold text-[#17251B]">{business.name}</span>{" "}
              is being upgraded automatically.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link href="/dashboard">
                <Button className="w-full sm:w-auto">Go to Dashboard</Button>
              </Link>
              <Link href="/dashboard/settings?tab=subscription">
                <Button variant="outline" className="w-full sm:w-auto">
                  View Subscription
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Plan Summary & Controls */}
            <div className="space-y-6 lg:col-span-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2E6] px-3 py-1 text-xs font-semibold text-[#245C35]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Upgrading {business.name}
                </span>
                <h1 className="mt-3 font-heading text-2xl font-extrabold tracking-tight text-[#17251B] sm:text-3xl">
                  Upgrade to {selectedPlan?.name}
                </h1>
                <p className="mt-1.5 text-sm text-[#69766B]">
                  {selectedPlan?.description ||
                    "Unlock full workspace capacity, staff scheduling, and advanced automations."}
                </p>
              </div>

              {/* Plan Switcher */}
              {plans.length > 1 && (
                <div className="rounded-[12px] border border-[#E3E9E1] bg-white p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#69766B]">
                    Select Plan
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {plans.map((p) => {
                      const active = p.slug === planSlug;
                      const isCurrent = p.slug === currentPlan?.slug;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isCurrent}
                          onClick={() => setPlanSlug(p.slug)}
                          className={`rounded-[10px] border p-3 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            active
                              ? "border-[#245C35] bg-[#EAF2E6]/60 ring-1 ring-[#245C35]"
                              : "border-[#E3E9E1] bg-white hover:border-[#A9D48F]"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-heading text-sm font-bold text-[#17251B]">
                              {p.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-[#69766B]">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-[#245C35]">
                            {formatCurrency(
                              cycle === "yearly"
                                ? p.price_yearly_cents
                                : p.price_monthly_cents,
                              p.currency
                            )}
                            /{cycle === "yearly" ? "yr" : "mo"}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Billing Cycle Toggle */}
                  <div className="pt-1">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#69766B]">
                      Billing Cycle
                    </p>
                    <div className="grid grid-cols-2 gap-2 rounded-[9px] bg-[#F0F4EE] p-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setCycle("monthly")}
                        className={`rounded-[7px] py-2 font-semibold transition-colors cursor-pointer ${
                          cycle === "monthly"
                            ? "bg-[#245C35] text-white shadow-xs"
                            : "text-[#69766B] hover:text-[#17251B]"
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setCycle("yearly")}
                        className={`rounded-[7px] py-2 font-semibold transition-colors cursor-pointer ${
                          cycle === "yearly"
                            ? "bg-[#245C35] text-white shadow-xs"
                            : "text-[#69766B] hover:text-[#17251B]"
                        }`}
                      >
                        Yearly (Save ~17%)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Included Features Card */}
              <div className="rounded-[12px] border border-[#E3E9E1] bg-white p-5 space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E3E9E1] pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[#69766B]">
                      booq {selectedPlan?.name} ({cycle === "yearly" ? "Annual" : "Monthly"})
                    </p>
                    <p className="mt-1 font-heading text-3xl font-extrabold text-[#245C35]">
                      {formatCurrency(priceCents, selectedPlan?.currency || "USD")}
                      <span className="text-sm font-normal text-[#69766B]">
                        /{cycle === "yearly" ? "year" : "month"}
                      </span>
                    </p>
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-[#17251B]">
                  {planHighlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#78B957]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-start gap-2.5 rounded-[9px] bg-[#F7F9F6] p-3 text-xs text-[#69766B]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#245C35]" />
                  <span>
                    Payments are securely processed by Paddle. You can manage invoices,
                    update payment methods, or cancel anytime from Settings.
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Dedicated Embedded Paddle Checkout */}
            <div className="lg:col-span-7">
              <div className="rounded-[14px] border border-[#E3E9E1] bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between border-b border-[#E3E9E1] pb-3">
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#17251B]">
                      Payment Details
                    </h2>
                    <p className="text-xs text-[#69766B]">
                      Complete your subscription for {business.name}
                    </p>
                  </div>
                </div>

                {frameError ? (
                  <div className="rounded-[10px] border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {frameError}
                  </div>
                ) : (
                  <div className="relative min-h-[540px]">
                    {loadingFrame && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[10px] bg-white/90">
                        <Loader2 className="h-6 w-6 animate-spin text-[#245C35]" />
                        <p className="text-xs font-medium text-[#69766B]">
                          Loading secure checkout...
                        </p>
                      </div>
                    )}
                    <div className="booq-paddle-checkout w-full" />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
