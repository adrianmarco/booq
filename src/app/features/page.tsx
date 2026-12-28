import Link from "next/link";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const ITEMS = [
  { title: "Public Booking Engine", desc: "Mobile-optimized multi-step booking flow with live slot calculation, custom intake questions, and .ics calendar invites." },
  { title: "Double-Booking Prevention", desc: "Server-side validation combined with PostgreSQL GiST exclusion constraints ensures simultaneous requests never overlap." },
  { title: "Calendar & Availability", desc: "Day, week, and month views with staff filters, breaks, holidays, buffer times, and advance notice windows." },
  { title: "Customer CRM", desc: "Automatic repeat customer matching, visit history, notes, segmentation, and CSV exports isolated per business." },
  { title: "Transactions & Payments", desc: "Record cash, card, or bank transfer payments, track partial and outstanding balances, and monitor refunds." },
  { title: "Analytics & Printable Reports", desc: "Live booking volume, completion rate, cancellation rate, revenue by service, and staff utilization." },
];

export default function FeaturesPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-10">
        <div className="max-w-2xl">
          <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">Features</h1>
          <p className="mt-3 text-base text-[#69766B]">
            Every tool required to run appointments, staff, customers, and operations from one workspace.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map((item) => (
            <Card key={item.title}>
              <CardContent className="p-6 space-y-2">
                <h2 className="font-heading text-lg font-bold text-[#245C35]">{item.title}</h2>
                <p className="text-sm text-[#69766B]">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div>
          <Link href="/auth/sign-up">
            <Button size="lg">Create Your Free Workspace</Button>
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
