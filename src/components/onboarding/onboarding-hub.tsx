"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  SlidersHorizontal,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { AiWebsiteBuilder } from "@/components/onboarding/ai-website-builder";

interface OnboardingHubProps {
  userEmail: string;
  initialGeminiConnected: boolean;
  initialGeminiHint: string | null;
  initialBusiness: any | null;
  initialHours: any[];
  initialSettings: any | null;
  initialServices: any[];
  initialWebsite: any | null;
}

export function OnboardingHub({
  userEmail,
  initialGeminiConnected,
  initialGeminiHint,
  initialBusiness,
  initialHours,
  initialSettings,
  initialServices,
  initialWebsite,
}: OnboardingHubProps) {
  const [mode, setMode] = useState<"gemini" | "choice" | "ai_builder" | "manual">(
    initialWebsite
      ? "ai_builder"
      : initialGeminiConnected
      ? "choice"
      : "gemini"
  );

  const [geminiConnected, setGeminiConnected] = useState(initialGeminiConnected);
  const [geminiHint, setGeminiHint] = useState<string | null>(initialGeminiHint);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(
    initialBusiness?.id || null
  );

  async function handleTestKey() {
    if (!apiKey.trim()) {
      toast.error("Please paste your Gemini API key first.");
      return;
    }
    setTesting(true);
    try {
      const res = await fetch("/api/ai/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKey.trim(), testOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Key validation failed");
        return;
      }
      toast.success(`Gemini connection verified (${data.model})!`);
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) {
      toast.error("Please paste your Gemini API key.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/ai/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          businessId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to save Gemini API key");
        return;
      }
      setGeminiConnected(true);
      setGeminiHint(data.keyHint);
      if (data.businessId) setBusinessId(data.businessId);
      setApiKey("");
      toast.success("Gemini AI connected securely!");
      setMode("choice");
    } finally {
      setSaving(false);
    }
  }

  if (mode === "manual") {
    return (
      <OnboardingWizard
        userEmail={userEmail}
        initialBusiness={initialBusiness}
        initialHours={initialHours}
        initialSettings={initialSettings}
        initialServices={initialServices}
      />
    );
  }

  if (mode === "ai_builder") {
    return (
      <div className="min-h-screen bg-[#F7F9F6] px-4 py-10">
        <AiWebsiteBuilder
          userEmail={userEmail}
          initialBusiness={
            initialBusiness || (businessId ? { id: businessId } : null)
          }
          initialServices={initialServices}
          initialHours={initialHours}
          initialWebsite={initialWebsite}
          onBackToChoice={() => setMode("choice")}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9F6] px-4 py-12">
      <div className="mb-8">
        <BooqLogo variant="compact" size="md" />
      </div>

      {/* STAGE 1: GEMINI API KEY SETUP */}
      {mode === "gemini" && (
        <div className="w-full max-w-lg space-y-6">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF2E6] text-[#245C35]">
              <KeyRound className="h-6 w-6" />
            </div>
            <RollingText
              as="h1"
              tier="heading"
              text="Let's connect your AI assistant."
              className="font-heading text-3xl font-extrabold text-[#17251B]"
            />
            <p className="mt-2 text-sm text-[#69766B]">
              Connect your Gemini API key to unlock AI powered website creation,
              content generation, and intelligent business setup.
            </p>
          </div>

          <div className="booq-card p-6 sm:p-8 space-y-5">
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#A9D48F] bg-[#EAF2E6] px-4 py-3 text-sm font-semibold text-[#245C35] transition-colors hover:bg-[#DCEBD4]"
            >
              <Sparkles className="h-4 w-4" />
              Get Your Free Gemini API Key
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <form onSubmit={handleSaveKey} className="space-y-4">
              <div>
                <Label htmlFor="gemini-key">Gemini API Key</Label>
                <div className="relative">
                  <Input
                    id="gemini-key"
                    type={showKey ? "text" : "password"}
                    placeholder="AIzaSy..."
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#69766B] hover:text-[#17251B] cursor-pointer"
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#69766B]">
                  Your key is encrypted server-side and never exposed to browsers or visitors.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestKey}
                  disabled={testing || saving || !apiKey.trim()}
                  className="sm:flex-1"
                >
                  {testing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Test Connection
                </Button>
                <Button
                  type="submit"
                  disabled={saving || testing || !apiKey.trim()}
                  className="sm:flex-1"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Validate &amp; Save Key
                </Button>
              </div>
            </form>

            <div className="border-t border-[#E3E9E1] pt-4 text-center">
              <button
                type="button"
                onClick={() => setMode("choice")}
                className="text-xs font-semibold text-[#69766B] hover:text-[#245C35] hover:underline cursor-pointer"
              >
                Skip for now — continue without AI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: CHOOSE YOUR NEXT STEP */}
      {mode === "choice" && (
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center">
            {geminiConnected && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#A9D48F] bg-[#EAF2E6] px-3 py-1 text-xs font-semibold text-[#245C35]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#78B957]" />
                Gemini Connected {geminiHint ? `(${geminiHint})` : ""}
              </div>
            )}
            <RollingText
              as="h1"
              tier="heading"
              text="How would you like to get started?"
              className="font-heading text-3xl font-extrabold text-[#17251B]"
            />
            <p className="mt-2 text-sm text-[#69766B]">
              You can switch between AI-assisted building and manual configuration anytime.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* OPTION A: BUILD MY WEBSITE WITH AI */}
            <div className="booq-card flex flex-col justify-between border-[#A9D48F] p-7 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF2E6]">
                    <BooqLogo variant="mascot" size="md" />
                  </div>
                  <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]">
                    <Sparkles className="h-3 w-3" /> Powered by Gemini AI
                  </Badge>
                </div>
                <div>
                  <h2 className="font-heading text-xl font-extrabold text-[#17251B]">
                    Build My Website With AI
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#69766B]">
                    Let Gemini build your business website and booking
                    experience. Just provide your business information and let
                    AI handle the initial setup.
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    if (!geminiConnected) {
                      toast.info("Connect your Gemini API key first to use the AI Website Builder.");
                      setMode("gemini");
                      return;
                    }
                    setMode("ai_builder");
                  }}
                >
                  Start Building <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* OPTION B: SET UP MY WORKSPACE */}
            <div className="booq-card flex flex-col justify-between p-7 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0F4EE] text-[#245C35]">
                  <SlidersHorizontal className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="font-heading text-xl font-extrabold text-[#17251B]">
                    Set Up My Workspace
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#69766B]">
                    Prefer to configure everything yourself? Set up your
                    services, staff, availability, and booking preferences
                    manually.
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <Button
                  variant="forest"
                  size="lg"
                  className="w-full"
                  onClick={() => setMode("manual")}
                >
                  Start Setup <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
