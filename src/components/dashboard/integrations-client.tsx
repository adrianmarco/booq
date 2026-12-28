"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Calendar,
  Video,
  Mail,
  CreditCard,
  Settings2,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Unplug,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge, Modal } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";

const PROVIDERS = [
  {
    key: "google_calendar",
    name: "Google Calendar",
    category: "Scheduling",
    description:
      "Two-way appointment sync that keeps your personal and staff Google Calendars aligned and prevents double bookings.",
    icon: Calendar,
    connectLabel: "Connect Google Calendar",
  },
  {
    key: "google_meet",
    name: "Google Meet",
    category: "Video Conferencing",
    description:
      "Automatically attach Google Meet links to online consultations and include join instructions in booking confirmations.",
    icon: Video,
    connectLabel: "Connect Google Meet",
  },
  {
    key: "gmail",
    name: "Gmail Notifications",
    category: "Google Workspace",
    description:
      "Send instant booking notifications to your Gmail and branded confirmations to customers directly from your authorized Gmail account.",
    icon: Mail,
    connectLabel: "Connect Gmail",
  },
  {
    key: "stripe",
    name: "Stripe Payments",
    category: "Payments",
    description:
      "Accept online cards, booking deposits, or full prepayments at checkout with automated refund tracking.",
    icon: CreditCard,
    connectLabel: "Connect Stripe",
  },
] as const;

type ProviderKey = (typeof PROVIDERS)[number]["key"];

export function IntegrationsClient({
  businessId,
  integrations: initialIntegrations,
  envReadiness,
  googleAccountConnected = false,
  googleAccountEmail = null,
}: {
  businessId: string;
  integrations: any[];
  envReadiness: Record<string, boolean>;
  googleAccountConnected?: boolean;
  googleAccountEmail?: string | null;
}) {
  const router = useRouter();
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [activeProvider, setActiveProvider] = useState<ProviderKey | null>(null);
  const [saving, setSaving] = useState(false);

  // Config modal form state
  const [accountEmail, setAccountEmail] = useState("");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [syncDirection, setSyncDirection] = useState("two_way");
  const [autoMeetLink, setAutoMeetLink] = useState(true);
  const [paymentMode, setPaymentMode] = useState("in_person");

  function openConfig(key: ProviderKey) {
    const existing = integrations.find((i) => i.provider === key);
    const cfg = (existing?.config || {}) as Record<string, any>;
    setAccountEmail(existing?.account_email || "");
    setReplyToEmail(cfg.reply_to || "");
    setSenderName(cfg.sender_name || "");
    setSyncDirection(cfg.sync_direction || "two_way");
    setAutoMeetLink(cfg.auto_meet_link ?? true);
    setPaymentMode(cfg.payment_mode || "in_person");
    setActiveProvider(key);
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProvider) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const hasServerCreds = Boolean(envReadiness[activeProvider]);

      const configPayload: Record<string, any> =
        activeProvider === "gmail"
          ? { sender_name: senderName.trim(), reply_to: replyToEmail.trim() }
          : activeProvider === "google_calendar"
          ? { sync_direction: syncDirection }
          : activeProvider === "google_meet"
          ? { auto_meet_link: autoMeetLink }
          : { payment_mode: paymentMode };

      const existing = integrations.find((i) => i.provider === activeProvider);

      const { data, error } = await supabase
        .from("integrations")
        .upsert(
          {
            business_id: businessId,
            provider: activeProvider,
            status: hasServerCreds ? existing?.status || "disconnected" : "disconnected",
            account_email: accountEmail.trim() || null,
            config: configPayload,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id,provider" }
        )
        .select("*")
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }

      if (activeProvider === "stripe") {
        await supabase
          .from("business_settings")
          .update({ payment_mode: paymentMode })
          .eq("business_id", businessId);
      }

      setIntegrations((prev) => {
        const idx = prev.findIndex((i) => i.provider === activeProvider);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = data;
          return next;
        }
        return [...prev, data];
      });

      toast.success(
        hasServerCreds
          ? "Integration preferences saved."
          : "Preferences saved. Live OAuth/gateway activation will become available once enabled by your platform administrator."
      );
      setActiveProvider(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect(providerKey: ProviderKey) {
    if (providerKey === "google_calendar" || providerKey === "gmail") {
      await fetch("/api/google/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, service: providerKey }),
      });
    } else {
      const supabase = createClient();
      const { error } = await supabase
        .from("integrations")
        .update({ status: "disconnected", account_email: null })
        .eq("business_id", businessId)
        .eq("provider", providerKey);
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    setIntegrations((prev) =>
      prev.map((i) =>
        i.provider === providerKey
          ? { ...i, status: "disconnected", account_email: null }
          : i
      )
    );
    toast.success("Integration disconnected");
  }

  const activeMeta = PROVIDERS.find((p) => p.key === activeProvider) || null;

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
          Connect calendars, video meetings, email notifications, and payment gateways to streamline your workflow.
        </p>
      </div>

      {/* Google Account Status Banner */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EAF2E6]">
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            </div>
            <div>
              <p className="font-heading text-sm font-bold text-[#17251B]">
                Google Account
              </p>
              <p className="text-xs text-[#69766B]">
                {googleAccountConnected
                  ? `Signed in with Google (${googleAccountEmail}). Calendar and Gmail permissions are authorized separately below.`
                  : "Sign in with Google or authorize Google Calendar and Gmail individually below."}
              </p>
            </div>
          </div>
          <Badge
            className={
              googleAccountConnected
                ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                : "bg-[#F7F9F6] border-[#E3E9E1] text-[#69766B]"
            }
          >
            {googleAccountConnected ? "Google Account Connected" : "Not linked"}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {PROVIDERS.map((p, idx) => {
          const Icon = p.icon;
          const record = integrations.find((i) => i.provider === p.key);
          const isConnected = record?.status === "connected";

          return (
            <Card
              key={p.key}
              className="booq-stagger-item flex flex-col justify-between"
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <CardContent className="flex h-full flex-col justify-between p-6 space-y-5">
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[#EAF2E6] text-[#245C35]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-heading text-base font-bold text-[#17251B]">
                            {p.name}
                          </h3>
                        </div>
                        <p className="text-xs text-[#69766B]">
                          {isConnected && record?.account_email
                            ? record.account_email
                            : p.category}
                        </p>
                      </div>
                    </div>
                    <Badge
                      className={
                        isConnected
                          ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                          : "bg-[#F7F9F6] border-[#E3E9E1] text-[#69766B]"
                      }
                    >
                      {isConnected ? (
                        <>
                          <CheckCircle2 className="h-3 w-3 text-[#78B957]" />
                          Connected
                        </>
                      ) : (
                        "Not connected"
                      )}
                    </Badge>
                  </div>

                  <p className="text-sm leading-relaxed text-[#69766B]">
                    {p.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#E3E9E1] pt-4">
                  <div className="flex items-center gap-2">
                    {(p.key === "google_calendar" || p.key === "gmail") &&
                    envReadiness[p.key] &&
                    !isConnected ? (
                      <a
                        href={`/api/google/connect?service=${p.key}&businessId=${businessId}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-[#78B957] px-3 text-xs font-medium text-white transition-colors hover:bg-[#68A847]"
                      >
                        {p.connectLabel} <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <Button
                        size="sm"
                        variant={isConnected ? "outline" : "primary"}
                        onClick={() => openConfig(p.key)}
                      >
                        {isConnected ? (
                          <>
                            <Settings2 className="h-3.5 w-3.5" /> Configure
                          </>
                        ) : (
                          <>
                            {p.connectLabel} <ExternalLink className="h-3.5 w-3.5" />
                          </>
                        )}
                      </Button>
                    )}
                  </div>

                  {isConnected && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => handleDisconnect(p.key)}
                    >
                      <Unplug className="h-3.5 w-3.5" /> Disconnect
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Integration Configuration Modal */}
      <Modal
        open={Boolean(activeMeta)}
        onClose={() => setActiveProvider(null)}
        title={activeMeta ? `Configure ${activeMeta.name}` : "Configure Integration"}
        description={activeMeta?.description}
        maxWidth="md"
      >
        {activeProvider && (
          <form onSubmit={handleSaveConfig} className="space-y-4">
            {(activeProvider === "google_calendar" ||
              activeProvider === "google_meet") && (
              <>
                <div>
                  <Label>Google Account Email</Label>
                  <Input
                    type="email"
                    placeholder="owner@yourbusiness.com"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                  />
                </div>
                {activeProvider === "google_calendar" ? (
                  <div>
                    <Label>Sync Mode</Label>
                    <Select
                      value={syncDirection}
                      onChange={(e) => setSyncDirection(e.target.value)}
                    >
                      <option value="two_way">
                        Two-way sync (block busy events &amp; push booq bookings)
                      </option>
                      <option value="outbound">
                        Outbound only (push booq bookings to Google Calendar)
                      </option>
                    </Select>
                  </div>
                ) : (
                  <label className="flex items-center gap-3 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5 text-sm font-medium text-[#17251B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMeetLink}
                      onChange={(e) => setAutoMeetLink(e.target.checked)}
                      className="h-4 w-4 accent-[#245C35]"
                    />
                    Auto-generate Google Meet links for Online services
                  </label>
                )}
              </>
            )}

            {activeProvider === "gmail" && (
              <>
                <div>
                  <Label>Sender Display Name</Label>
                  <Input
                    placeholder="Your Business via booq"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Reply-To Email</Label>
                  <Input
                    type="email"
                    placeholder="bookings@yourbusiness.com"
                    value={replyToEmail}
                    onChange={(e) => setReplyToEmail(e.target.value)}
                  />
                </div>
              </>
            )}

            {activeProvider === "stripe" && (
              <>
                <div>
                  <Label>Checkout Payment Policy</Label>
                  <Select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                  >
                    <option value="in_person">Collect payment in person</option>
                    <option value="optional">Optional online payment</option>
                    <option value="required">Require payment before booking</option>
                  </Select>
                </div>
                <div>
                  <Label>Billing Contact Email</Label>
                  <Input
                    type="email"
                    placeholder="billing@yourbusiness.com"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-[#E3E9E1] pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveProvider(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Preferences
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
