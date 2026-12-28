import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, CalendarCheck2, ShieldCheck, Users } from "lucide-react";
import { RollingText } from "@/components/motion/motion-primitives";

const GUIDES = [
  {
    icon: CalendarCheck2,
    title: "Setting up services & availability",
    body: "Create services under Services, configure weekly hours and holidays under Availability, and publish your booking page under Booking Page.",
  },
  {
    icon: Users,
    title: "Inviting staff & managing roles",
    body: "Add team members in Staff, choose Staff or Manager role, and copy their unique invitation link so they can sign in to view assigned bookings.",
  },
  {
    icon: ShieldCheck,
    title: "Double-booking protection",
    body: "booq enforces staff availability and overlap exclusion directly inside PostgreSQL so simultaneous booking requests can never double-book a slot.",
  },
  {
    icon: BookOpen,
    title: "Recording payments & exporting reports",
    body: "Record cash, card, or bank transfer payments inside any booking detail modal, monitor balances in Transactions, and export CSVs anytime.",
  },
];

export default function DashboardHelpPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Help Center"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Guides for operating your booq workspace smoothly.
          </p>
        </div>
        <Link href="/dashboard/support">
          <Button size="sm">Contact Support</Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((g) => {
          const Icon = g.icon;
          return (
            <Card key={g.title}>
              <CardHeader className="flex flex-row items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF2E6] text-[#245C35]">
                  <Icon className="h-4 w-4" />
                </div>
                <CardTitle>{g.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[#69766B]">{g.body}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
