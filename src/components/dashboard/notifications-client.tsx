"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell, Mail, Save, RefreshCw, CheckCheck, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";

export function NotificationsClient({
  businessId,
  canManage,
  initialNotifications,
  initialTemplates,
  initialSettings,
}: {
  businessId: string;
  canManage: boolean;
  initialNotifications: any[];
  initialTemplates: any[];
  initialSettings: any;
}) {
  const [notifs, setNotifs] = useState(initialNotifications);
  const [templates, setTemplates] = useState(initialTemplates);
  const [autoConfirm, setAutoConfirm] = useState<boolean>(
    initialSettings?.auto_confirm_email ?? true
  );
  const [notifyBiz, setNotifyBiz] = useState<boolean>(
    initialSettings?.notify_business_on_booking ?? true
  );
  const [reminder24, setReminder24] = useState<boolean>(
    (initialSettings?.reminder_hours || [24, 2]).includes(24)
  );
  const [reminder2, setReminder2] = useState<boolean>(
    (initialSettings?.reminder_hours || [24, 2]).includes(2)
  );
  const [saving, setSaving] = useState(false);

  async function savePreferences() {
    setSaving(true);
    try {
      const supabase = createClient();
      const hours: number[] = [];
      if (reminder24) hours.push(24);
      if (reminder2) hours.push(2);
      const { error } = await supabase
        .from("business_settings")
        .update({
          auto_confirm_email: autoConfirm,
          notify_business_on_booking: notifyBiz,
          reminder_hours: hours,
        })
        .eq("business_id", businessId);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Notification preferences saved");
    } finally {
      setSaving(false);
    }
  }

  async function saveTemplate(tpl: any) {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notification_templates")
        .update({
          subject: tpl.subject,
          body_markdown: tpl.body_markdown,
          is_enabled: tpl.is_enabled,
        })
        .eq("id", tpl.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Template "${tpl.event_type}" saved`);
    } finally {
      setSaving(false);
    }
  }

  async function markAllRead() {
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ status: "read", read_at: new Date().toISOString() })
      .eq("business_id", businessId)
      .eq("channel", "in_app");
    setNotifs((prev) =>
      prev.map((n) => (n.channel === "in_app" ? { ...n, status: "read" } : n))
    );
    toast.success("All in-app notifications marked read");
  }

  async function retryNotification(id: string) {
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ status: "queued" })
      .eq("id", id);
    setNotifs((prev) =>
      prev.map((n) => (n.id === id ? { ...n, status: "queued" } : n))
    );
    toast.success("Notification re-queued for delivery");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Notifications & Automations"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Configure reminder schedules, customize email templates, and monitor delivery logs.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>

      {/* Reminder & Delivery Settings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Reminder &amp; Event Preferences</CardTitle>
            <CardDescription>
              Control automated confirmations and pre-appointment reminders
            </CardDescription>
          </div>
          {canManage && (
            <Button size="sm" onClick={savePreferences} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Preferences
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {[
            {
              label: "Send customer booking confirmation emails",
              checked: autoConfirm,
              set: setAutoConfirm,
            },
            {
              label: "Notify business team on new bookings & cancellations",
              checked: notifyBiz,
              set: setNotifyBiz,
            },
            {
              label: "Send reminder 24 hours before appointment",
              checked: reminder24,
              set: setReminder24,
            },
            {
              label: "Send reminder 2 hours before appointment",
              checked: reminder2,
              set: setReminder2,
            },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center gap-3 rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5 text-sm font-medium text-[#17251B] cursor-pointer"
            >
              <input
                type="checkbox"
                disabled={!canManage}
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="h-4 w-4 accent-[#245C35]"
              />
              {item.label}
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Email Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#245C35]" /> Email Templates
          </CardTitle>
          <CardDescription>
            Available placeholders: {"{{customer_name}}"}, {"{{business_name}}"}, {"{{service_name}}"}, {"{{date_time}}"}, {"{{reference}}"}, {"{{manage_url}}"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {templates.map((tpl, idx) => (
            <div
              key={tpl.id}
              className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-heading text-sm font-bold capitalize text-[#17251B]">
                  {String(tpl.event_type).replace(/_/g, " ")}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tpl.is_enabled}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...tpl, is_enabled: e.target.checked };
                        setTemplates(next);
                      }}
                      className="h-3.5 w-3.5 accent-[#245C35]"
                    />
                    Enabled
                  </label>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => saveTemplate(templates[idx])}
                    >
                      Save
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <Label>Subject</Label>
                <Input
                  value={tpl.subject}
                  onChange={(e) => {
                    const next = [...templates];
                    next[idx] = { ...tpl, subject: e.target.value };
                    setTemplates(next);
                  }}
                />
              </div>
              <div>
                <Label>Body</Label>
                <Textarea
                  value={tpl.body_markdown}
                  onChange={(e) => {
                    const next = [...templates];
                    next[idx] = { ...tpl, body_markdown: e.target.value };
                    setTemplates(next);
                  }}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Notification Event Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#245C35]" /> Recent Notification Log
          </CardTitle>
          <CardDescription>
            Deduplicated event notifications and delivery statuses
          </CardDescription>
        </CardHeader>
        <CardContent>
          {notifs.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#69766B]">
              No notifications logged yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E3E9E1]">
              {notifs.map((n) => (
                <div
                  key={n.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#17251B]">{n.subject}</p>
                    <p className="text-[#69766B]">
                      {n.channel.toUpperCase()} · {n.recipient_email || "Workspace"} ·{" "}
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35] capitalize">
                      {n.status}
                    </Badge>
                    {n.status === "failed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retryNotification(n.id)}
                      >
                        <RefreshCw className="h-3 w-3" /> Retry
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
