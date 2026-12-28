"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Bot,
  Save,
  Send,
  Sparkles,
  Loader2,
  KeyRound,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";
import { RollingNumber } from "@/components/ui/rolling-number";

export function AiReceptionistClient({
  business,
  initialConfig,
  geminiConnected: initialGeminiConnected,
  geminiHint: initialGeminiHint,
  analytics,
}: {
  business: { id: string; name: string; slug: string };
  initialConfig: any | null;
  geminiConnected: boolean;
  geminiHint: string | null;
  analytics: {
    totalConversations: number;
    uniqueVisitors: number;
    bookingsGenerated: number;
    humanHandoffs: number;
    conversionRate: number;
  };
}) {
  const [isEnabled, setIsEnabled] = useState<boolean>(initialConfig?.is_enabled ?? true);
  const [name, setName] = useState(
    initialConfig?.receptionist_name || `${business.name} Receptionist`
  );
  const [welcome, setWelcome] = useState(
    initialConfig?.welcome_message ||
      `Hi! Welcome to ${business.name}. I'm your virtual receptionist. How can I help you today?`
  );
  const [personality, setPersonality] = useState(
    initialConfig?.personality || "friendly, professional, and concise"
  );
  const [knowledge, setKnowledge] = useState(initialConfig?.knowledge_base || "");
  const [startersText, setStartersText] = useState(
    Array.isArray(initialConfig?.suggested_questions)
      ? initialConfig.suggested_questions.join("\n")
      : "What services do you offer?\nWhat are your operating hours?\nI'd like to book an appointment"
  );
  const [allowBooking, setAllowBooking] = useState<boolean>(
    initialConfig?.allow_booking ?? true
  );
  const [escalationEmail, setEscalationEmail] = useState(
    initialConfig?.escalation_email || ""
  );
  const [saving, setSaving] = useState(false);

  // Gemini key quick update
  const [geminiConnected, setGeminiConnected] = useState(initialGeminiConnected);
  const [geminiHint, setGeminiHint] = useState(initialGeminiHint);
  const [newApiKey, setNewApiKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  // Live preview test chat
  const [previewInput, setPreviewInput] = useState("");
  const [previewMsgs, setPreviewMsgs] = useState<
    Array<{ sender: "visitor" | "assistant"; content: string }>
  >([{ sender: "assistant", content: welcome }]);
  const [previewBusy, setPreviewBusy] = useState(false);

  async function saveConfig() {
    setSaving(true);
    try {
      const supabase = createClient();
      const starters = startersText
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean);

      const { error } = await supabase.from("ai_receptionist_configs").upsert(
        {
          business_id: business.id,
          is_enabled: isEnabled,
          receptionist_name: name.trim(),
          welcome_message: welcome.trim(),
          personality: personality.trim(),
          knowledge_base: knowledge.trim(),
          suggested_questions: starters,
          allow_booking: allowBooking,
          escalation_email: escalationEmail.trim(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "business_id" }
      );
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("AI Receptionist settings saved!");
    } finally {
      setSaving(false);
    }
  }

  async function saveGeminiKey(e: React.FormEvent) {
    e.preventDefault();
    if (!newApiKey.trim()) return;
    setSavingKey(true);
    try {
      const res = await fetch("/api/ai/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: newApiKey.trim(), businessId: business.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Invalid Gemini API key");
        return;
      }
      setGeminiConnected(true);
      setGeminiHint(data.keyHint);
      setNewApiKey("");
      toast.success("Gemini API key verified and saved!");
    } finally {
      setSavingKey(false);
    }
  }

  async function removeGeminiKey() {
    await fetch(`/api/ai/gemini-key?businessId=${business.id}`, { method: "DELETE" });
    setGeminiConnected(false);
    setGeminiHint(null);
    toast.success("Gemini API key removed");
  }

  async function sendPreviewTest(e: React.FormEvent) {
    e.preventDefault();
    if (!previewInput.trim() || previewBusy) return;
    const msg = previewInput.trim();
    const next = [...previewMsgs, { sender: "visitor" as const, content: msg }];
    setPreviewMsgs(next);
    setPreviewInput("");
    setPreviewBusy(true);
    try {
      const res = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: business.slug,
          message: msg,
          visitorId: "owner_preview",
          history: next.slice(-8),
        }),
      });
      const data = await res.json();
      setPreviewMsgs((prev) => [
        ...prev,
        {
          sender: "assistant",
          content:
            data.reply ||
            data.error ||
            "Publish your booking page first to test live chat responses.",
        },
      ]);
    } finally {
      setPreviewBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="AI Receptionist"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Configure your 24/7 virtual front desk, manage Gemini AI access, and track chatbot bookings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/inbox">
            <Button variant="outline" size="sm">
              <MessageSquare className="h-4 w-4" /> View Conversations
            </Button>
          </Link>
          <Button size="sm" onClick={saveConfig} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Configuration
          </Button>
        </div>
      </div>

      {/* Real Chatbot Analytics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Conversations", value: analytics.totalConversations, format: "integer" as const },
          { label: "Unique Visitors", value: analytics.uniqueVisitors, format: "integer" as const },
          { label: "Bookings via AI", value: analytics.bookingsGenerated, format: "integer" as const },
          { label: "Conversion Rate", value: analytics.conversionRate, format: "percent" as const },
          { label: "Human Handoffs", value: analytics.humanHandoffs, format: "integer" as const },
        ].map((stat, idx) => (
          <Card key={stat.label} className="booq-stagger-item" style={{ animationDelay: `${idx * 45}ms` }}>
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase text-[#69766B]">{stat.label}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-[#17251B] tabular-nums">
                <RollingNumber value={stat.value} format={stat.format} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Gemini API Key Status Card */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#245C35]" /> Gemini AI Connection
            </CardTitle>
            <CardDescription>
              Encrypted server-side storage. Used for AI website generation and your virtual receptionist.
            </CardDescription>
          </div>
          <Badge
            className={
              geminiConnected
                ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }
          >
            {geminiConnected ? (
              <>
                <CheckCircle2 className="h-3 w-3 text-[#78B957]" /> Connected ({geminiHint})
              </>
            ) : (
              "Not connected"
            )}
          </Badge>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveGeminiKey} className="flex flex-wrap items-center gap-2">
            <Input
              type="password"
              className="flex-1 min-w-[240px]"
              placeholder={geminiConnected ? "Paste a new Gemini API key to rotate..." : "Paste your Gemini API key (AIzaSy...)"}
              value={newApiKey}
              onChange={(e) => setNewApiKey(e.target.value)}
            />
            <Button type="submit" variant="forest" size="sm" disabled={savingKey || !newApiKey.trim()}>
              {savingKey && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Validate &amp; Save
            </Button>
            {geminiConnected && (
              <Button type="button" variant="outline" size="sm" onClick={removeGeminiKey}>
                Remove Key
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Customization Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[#245C35]" /> Receptionist Settings
            </CardTitle>
            <CardDescription>Customize tone, knowledge base, and booking permissions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between rounded-[10px] border border-[#A9D48F] bg-[#EAF2E6]/60 p-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-bold text-[#245C35]">Enable AI Receptionist</p>
                <p className="text-xs text-[#245C35]/80">
                  Show the floating chat widget on your public website and booking page.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#245C35]"
              />
            </label>

            <div>
              <Label>Receptionist Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div>
              <Label>Welcome Message</Label>
              <Textarea value={welcome} onChange={(e) => setWelcome(e.target.value)} />
            </div>

            <div>
              <Label>Personality &amp; Communication Style</Label>
              <Input
                value={personality}
                onChange={(e) => setPersonality(e.target.value)}
                placeholder="e.g. warm, concise, luxury spa concierge"
              />
            </div>

            <div>
              <Label>Business Knowledge Base</Label>
              <Textarea
                className="min-h-[120px]"
                value={knowledge}
                onChange={(e) => setKnowledge(e.target.value)}
                placeholder="Add parking instructions, preparation tips, special policies, or extra FAQs..."
              />
            </div>

            <div>
              <Label>Suggested Conversation Starters (one per line)</Label>
              <Textarea
                value={startersText}
                onChange={(e) => setStartersText(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium text-[#17251B] cursor-pointer">
              <input
                type="checkbox"
                checked={allowBooking}
                onChange={(e) => setAllowBooking(e.target.checked)}
                className="h-4 w-4 accent-[#245C35]"
              />
              Allow visitors to complete bookings directly inside chat
            </label>

            <div>
              <Label>Human Escalation Email</Label>
              <Input
                type="email"
                value={escalationEmail}
                onChange={(e) => setEscalationEmail(e.target.value)}
                placeholder="owner@business.com"
              />
            </div>
          </CardContent>
        </Card>

        {/* Live Test Preview */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#78B957]" /> Live Chatbot Preview
            </CardTitle>
            <CardDescription>
              Test how your receptionist answers questions using your live business data
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div className="h-[380px] space-y-3 overflow-y-auto rounded-[12px] border border-[#E3E9E1] bg-[#F7F9F6] p-4">
              {previewMsgs.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.sender === "visitor" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.sender === "visitor"
                        ? "bg-[#245C35] text-white"
                        : "border border-[#E3E9E1] bg-white text-[#17251B]"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {previewBusy && (
                <p className="text-xs text-[#69766B]">Thinking...</p>
              )}
            </div>

            <form onSubmit={sendPreviewTest} className="flex gap-2">
              <Input
                placeholder="Ask a test question, e.g. What services do you offer?"
                value={previewInput}
                onChange={(e) => setPreviewInput(e.target.value)}
              />
              <Button type="submit" disabled={previewBusy || !previewInput.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
