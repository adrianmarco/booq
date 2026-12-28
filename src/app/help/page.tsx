import Link from "next/link";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PublicHelpPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 space-y-8">
        <div>
          <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">Help Center</h1>
          <p className="mt-2 text-base text-[#69766B]">
            Quick answers for business owners, staff, and customers using booq.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { t: "Getting Started", d: "Create an account, complete the 5-step onboarding wizard, and publish your unique /book/your-business link." },
            { t: "Managing Staff & Roles", d: "Invite team members as Staff or Managers under Dashboard → Staff and assign them to specific services." },
            { t: "Preventing Double Bookings", d: "Configure weekly hours, buffer times, and blocked dates under Availability. Server-side validation enforces every rule." },
            { t: "Customer Self-Service", d: "Every booking generates a secure management link allowing customers to download calendar invites, reschedule, or cancel." },
          ].map((item) => (
            <Card key={item.t}>
              <CardContent className="p-6 space-y-2">
                <h2 className="font-heading text-base font-bold text-[#245C35]">{item.t}</h2>
                <p className="text-sm text-[#69766B]">{item.d}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <Link href="/contact">
          <Button variant="outline">Still need help? Contact Support</Button>
        </Link>
      </div>
    </MarketingLayout>
  );
}
