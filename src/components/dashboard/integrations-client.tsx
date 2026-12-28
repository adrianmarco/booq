"use client";

import { Calendar, Video, Mail, CreditCard, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";

const PROVIDERS = [
  {
    key: "google_calendar",
    name: "Google Calendar",
    description:
      "Two-way appointment sync that prevents double bookings across your external Google Calendar.",
    icon: Calendar,
    requiredEnv: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET",
  },
  {
    key: "google_meet",
    name: "Google Meet",
    description:
      "Automatically generate video conferencing links for online services and include them in confirmations.",
    icon: Video,
    requiredEnv: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET",
  },
  {
    key: "email_smtp",
    name: "Transactional Email (Resend)",
    description:
      "Deliver branded booq booking confirmations, updates, cancellations, and reminders with delivery logs.",
    icon: Mail,
    requiredEnv: "RESEND_API_KEY, EMAIL_FROM",
  },
  {
    key: "stripe",
    name: "Stripe Payments",
    description:
      "Collect online deposits or full prepayments at checkout with verified webhook settlement and refunds.",
    icon: CreditCard,
    requiredEnv: "STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET",
  },
] as const;

export function IntegrationsClient({
  integrations,
  envReadiness,
}: {
  businessId: string;
  integrations: any[];
  envReadiness: Record<string, boolean>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <RollingText
          as="h1"
          tier="heading"
          text="Integrations"
          className="font-heading text-2xl font-extrabold text-[#17251B]"
        />
        <p className="text-sm text-[#69766B]">
          Connect calendars, video conferencing, email delivery, and payment gateways. Integrations remain Disconnected until server credentials and OAuth authorization are verified.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PROVIDERS.map((p) => {
          const Icon = p.icon;
          const record = integrations.find((i) => i.provider === p.key);
          const isConnected = record?.status === "connected";
          const hasServerCreds = envReadiness[p.key];

          return (
            <Card key={p.key}>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#EAF2E6] text-[#245C35]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-heading text-base font-bold text-[#17251B]">
                        {p.name}
                      </h3>
                      <p className="text-xs text-[#69766B]">
                        {record?.account_email || "Not connected"}
                      </p>
                    </div>
                  </div>
                  <Badge
                    className={
                      isConnected
                        ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                        : "bg-slate-100 border-slate-200 text-slate-600"
                    }
                  >
                    {isConnected ? "Connected" : "Disconnected"}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-[#69766B]">
                  {p.description}
                </p>

                {!hasServerCreds && (
                  <div className="flex items-start gap-2 rounded-[9px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">Server credentials required</p>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        Configure <code className="font-mono">{p.requiredEnv}</code> in your deployment environment variables to enable live connection.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
