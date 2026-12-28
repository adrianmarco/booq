import Link from "next/link";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const SOLUTIONS = [
  { name: "Clinics & Healthcare", desc: "Manage patient appointments, specialist schedules, intake questions, and buffer times between visits." },
  { name: "Beauty Salons & Spas", desc: "Let clients pick services and stylists online while preventing overlapping chair reservations." },
  { name: "Freelancers & Consultants", desc: "Share one clean booking link for discovery calls and paid consultations in your local time zone." },
  { name: "Fitness Studios & Wellness", desc: "Coordinate trainers, individual sessions, and recurring operating hours with instant confirmations." },
  { name: "Education & Tutors", desc: "Schedule lessons, track student histories, and allow parents or students to reschedule cleanly." },
  { name: "Professional Services", desc: "Organize client meetings, track consultation fees, and export clean operational reports." },
];

export default function SolutionsPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-10">
        <div className="max-w-2xl">
          <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">Solutions</h1>
          <p className="mt-3 text-base text-[#69766B]">
            Tailored for every business that depends on reliable appointments and organized customer operations.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS.map((s) => (
            <Card key={s.name}>
              <CardContent className="p-6 space-y-2">
                <h2 className="font-heading text-lg font-bold text-[#245C35]">{s.name}</h2>
                <p className="text-sm text-[#69766B]">{s.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <Link href="/auth/sign-up">
          <Button size="lg">Get Started with booq</Button>
        </Link>
      </div>
    </MarketingLayout>
  );
}
