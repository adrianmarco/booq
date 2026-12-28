import Link from "next/link";
import {
  CalendarCheck2,
  Users,
  Clock,
  Globe,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Stethoscope,
  Scissors,
  Briefcase,
  Dumbbell,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  RollingText,
  ScrollReveal,
  FaqAccordion,
} from "@/components/motion/motion-primitives";
import { formatCurrency } from "@/lib/utils";

const FEATURES = [
  {
    icon: Globe,
    title: "Dedicated Public Booking Page",
    desc: "Every business gets a fast, mobile-ready booking URL with real-time slot availability and instant confirmations.",
  },
  {
    icon: CalendarCheck2,
    title: "Conflict-Free Scheduling Engine",
    desc: "Server-side availability checks, buffer times, operating hours, and database-level overlap protection prevent double bookings.",
  },
  {
    icon: Users,
    title: "Built-in Customer CRM",
    desc: "Automatically track customer profiles, repeat visits, notes, and complete booking history inside your isolated workspace.",
  },
  {
    icon: Clock,
    title: "Staff & Availability Control",
    desc: "Assign services to specialists, set individual working hours, block holidays, and enforce role-based access control.",
  },
  {
    icon: BarChart3,
    title: "Live Operations Analytics",
    desc: "Monitor bookings, completion rates, cancellations, and recorded revenue with CSV exports and printable reports.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-Tenant Security",
    desc: "Row-level tenant isolation ensures your customers, appointments, and financial records stay strictly private to your business.",
  },
];

const CATEGORIES = [
  { icon: Stethoscope, name: "Clinics & Healthcare" },
  { icon: Scissors, name: "Beauty Salons & Spas" },
  { icon: Briefcase, name: "Freelancers & Consultants" },
  { icon: Dumbbell, name: "Fitness & Wellness Studios" },
  { icon: GraduationCap, name: "Tutors & Education" },
  { icon: Sparkles, name: "Professional Services" },
];

const FAQS = [
  {
    q: "How quickly can I start accepting bookings?",
    a: "Sign up, complete the 5-step onboarding wizard to add your hours and first services, and publish your booking link in minutes.",
  },
  {
    q: "How does booq prevent double bookings?",
    a: "Availability is validated on the server immediately before booking creation, backed by a PostgreSQL exclusion constraint that blocks overlapping staff bookings even under simultaneous requests.",
  },
  {
    q: "Can customers reschedule or cancel their own appointments?",
    a: "Yes. When enabled in your settings, customers receive a secure self-service link with their booking confirmation to reschedule or cancel eligible appointments.",
  },
  {
    q: "Is my business data isolated from other businesses?",
    a: "Yes. Every tenant table is protected by PostgreSQL Row Level Security and server-side membership validation.",
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  return (
    <MarketingLayout>
      {/* Hero */}
      <section className="border-b border-[#E3E9E1] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <ScrollReveal immediate delayMs={110} durationMs={480}>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#A9D48F] bg-[#EAF2E6] px-4 py-1.5 text-xs font-bold text-[#245C35]">
                One platform. Every booking. Everything organized.
              </span>
            </ScrollReveal>

            <div className="mt-6">
              <RollingText
                as="h1"
                tier="hero"
                delayMs={140}
                lines={["Every booking.", "One beautiful workspace."]}
                className="font-heading text-4xl font-extrabold tracking-tight text-[#17251B] sm:text-5xl lg:text-[54px] lg:leading-[1.12]"
              />
            </div>

            <ScrollReveal immediate delayMs={380} durationMs={520}>
              <p className="mt-5 text-base leading-relaxed text-[#69766B] sm:text-lg">
                Manage appointments, customers, schedules, and business operations
                without the hassle. Everything your business needs to stay
                organized, all in one place.
              </p>
            </ScrollReveal>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <ScrollReveal immediate delayMs={470} durationMs={460}>
                <Link href="/auth/sign-up">
                  <Button size="lg" className="px-7">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </ScrollReveal>
              <ScrollReveal immediate delayMs={560} durationMs={460}>
                <Link href="/features">
                  <Button variant="outline" size="lg" className="px-7">
                    Explore Features
                  </Button>
                </Link>
              </ScrollReveal>
            </div>
          </div>

          {/* Product Dashboard Preview */}
          <ScrollReveal immediate variant="scale" delayMs={620} durationMs={720}>
            <div className="mt-14 overflow-hidden rounded-[16px] border border-[#E3E9E1] bg-[#F7F9F6] shadow-lg">
            <div className="grid min-h-[340px] md:grid-cols-[210px_1fr]">
              <div className="hidden flex-col justify-between bg-[#245C35] p-5 text-white md:flex">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-[#78B957]" />
                    <span className="font-heading text-base font-extrabold">booq</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-white/80">
                    {["Overview", "Calendar", "Bookings", "Customers", "Services", "Staff", "Analytics"].map(
                      (item, idx) => (
                        <div
                          key={item}
                          className={`rounded-lg px-3 py-2 font-medium ${
                            idx === 0 ? "bg-white/15 text-white" : ""
                          }`}
                        >
                          {item}
                        </div>
                      )
                    )}
                  </div>
                </div>
                <div className="rounded-lg bg-[#78B957] px-3 py-2 text-center text-[11px] font-semibold">
                  Public Booking Page Live
                </div>
              </div>
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[#E3E9E1] pb-4">
                  <div>
                    <p className="font-heading text-base font-bold text-[#17251B]">
                      Workspace Overview
                    </p>
                    <p className="text-xs text-[#69766B]">
                      Real-time appointments, revenue, and team schedule
                    </p>
                  </div>
                  <span className="rounded-full bg-[#EAF2E6] px-3 py-1 text-xs font-semibold text-[#245C35]">
                    All Systems Organized
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { label: "Booking Calendar", sub: "Day / Week / Month views" },
                    { label: "Zero Double Bookings", sub: "Server + DB conflict guard" },
                    { label: "Customer Profiles", sub: "History & payment tracking" },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="rounded-[10px] border border-[#E3E9E1] bg-white p-4"
                    >
                      <p className="font-heading text-sm font-bold text-[#245C35]">
                        {box.label}
                      </p>
                      <p className="mt-1 text-xs text-[#69766B]">{box.sub}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-[10px] border border-[#E3E9E1] bg-white p-4">
                  <div className="flex items-end gap-2 h-24 pt-4">
                    {[35, 52, 44, 68, 60, 82, 74, 92, 78, 88].map((h, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-t-md"
                        style={{
                          height: `${h}%`,
                          backgroundColor: idx % 2 === 0 ? "#245C35" : "#78B957",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Business Categories */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <RollingText
            as="h2"
            tier="heading"
            triggerOnScroll
            lines={["Built for appointment-driven businesses"]}
            className="font-heading text-2xl font-extrabold text-[#17251B] sm:text-3xl"
          />
          <ScrollReveal delayMs={100}>
            <p className="mt-2 text-sm text-[#69766B]">
              Replace scattered social media DMs, spreadsheets, and missed calls with one dependable system.
            </p>
          </ScrollReveal>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c, idx) => {
            const Icon = c.icon;
            return (
              <ScrollReveal key={c.name} delayMs={idx * 70} durationMs={460}>
                <div className="flex items-center gap-3.5 rounded-[12px] border border-[#E3E9E1] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A9D48F] hover:shadow-xs">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EAF2E6] text-[#245C35]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-heading text-sm font-bold text-[#17251B]">
                    {c.name}
                  </span>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Features Grid */}
      <section className="border-y border-[#E3E9E1] bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <RollingText
              as="h2"
              tier="heading"
              triggerOnScroll
              lines={["Everything you need to run bookings end-to-end"]}
              className="font-heading text-2xl font-extrabold text-[#17251B] sm:text-3xl"
            />
            <ScrollReveal delayMs={100}>
              <p className="mt-2 text-sm text-[#69766B]">
                Designed for clarity, speed, and real operational reliability.
              </p>
            </ScrollReveal>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <ScrollReveal key={f.title} delayMs={idx * 75} durationMs={480}>
                  <Card className="h-full">
                    <CardContent className="p-6 space-y-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EAF2E6] text-[#245C35]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="font-heading text-base font-bold text-[#17251B]">
                        {f.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#69766B]">
                        {f.desc}
                      </p>
                    </CardContent>
                  </Card>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <RollingText
            as="h2"
            tier="heading"
            triggerOnScroll
            lines={["How booq works"]}
            className="font-heading text-2xl font-extrabold text-[#17251B] sm:text-3xl"
          />
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Configure your workspace",
              desc: "Add your business details, weekly hours, services, and staff availability in our guided setup.",
            },
            {
              step: "02",
              title: "Share your booking link",
              desc: "Publish your dedicated booq booking page and share it on your website, Instagram bio, or messages.",
            },
            {
              step: "03",
              title: "Manage everything in one place",
              desc: "Confirm bookings, track payments, manage repeat customers, and monitor performance from one dashboard.",
            },
          ].map((item, idx) => (
            <ScrollReveal key={item.step} delayMs={idx * 90} durationMs={500}>
              <div className="booq-card h-full p-6 space-y-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CFD9CC]">
                <span className="font-heading text-sm font-extrabold text-[#78B957]">
                  STEP {item.step}
                </span>
                <h3 className="font-heading text-lg font-bold text-[#17251B]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#69766B]">{item.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="border-y border-[#E3E9E1] bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <RollingText
              as="h2"
              tier="heading"
              triggerOnScroll
              lines={["Simple, transparent plans"]}
              className="font-heading text-2xl font-extrabold text-[#17251B] sm:text-3xl"
            />
            <ScrollReveal delayMs={100}>
              <p className="mt-2 text-sm text-[#69766B]">
                Start free on Starter and scale as your team grows.
              </p>
            </ScrollReveal>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {(plans || []).map((p: any, idx: number) => (
              <ScrollReveal key={p.id} delayMs={idx * 95} durationMs={500}>
                <Card
                  className={
                    p.slug === "professional"
                      ? "h-full border-[#78B957] ring-1 ring-[#78B957]"
                      : "h-full"
                  }
                >
                  <CardContent className="p-6 space-y-4">
                    <h3 className="font-heading text-xl font-extrabold text-[#17251B]">
                      {p.name}
                    </h3>
                    <p className="font-heading text-3xl font-extrabold text-[#245C35]">
                      {p.price_monthly_cents === 0
                        ? "Free"
                        : formatCurrency(p.price_monthly_cents, p.currency)}
                      {p.price_monthly_cents > 0 && (
                        <span className="text-sm font-normal text-[#69766B]">/mo</span>
                      )}
                    </p>
                    <p className="text-sm text-[#69766B]">{p.description}</p>
                    <ul className="space-y-2 text-xs text-[#17251B]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Up to {p.max_staff} staff members
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Up to {p.max_services} services
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#78B957]" /> Dedicated public booking page
                      </li>
                    </ul>
                    <Link href="/auth/sign-up" className="block pt-2">
                      <Button
                        variant={p.slug === "professional" ? "primary" : "outline"}
                        className="w-full"
                      >
                        Get Started
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <RollingText
            as="h2"
            tier="heading"
            triggerOnScroll
            lines={["Frequently asked questions"]}
            className="font-heading text-2xl font-extrabold text-[#17251B] sm:text-3xl"
          />
        </div>
        <ScrollReveal delayMs={100} className="mt-8">
          <FaqAccordion items={FAQS} />
        </ScrollReveal>
      </section>
    </MarketingLayout>
  );
}
