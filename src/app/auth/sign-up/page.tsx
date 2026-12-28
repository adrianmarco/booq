"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ArrowRight, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function SignUpPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }

      if (data.session) {
        toast.success("Account created! Let's set up your business.");
        router.push("/onboarding");
        router.refresh();
      } else {
        router.push(`/auth/verify-email?email=${encodeURIComponent(email.trim())}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F7F9F6]">
      <div className="hidden w-[44%] flex-col justify-between bg-[#245C35] p-12 text-white lg:flex">
        <Link href="/">
          <BooqLogo variant="compact" tone="light" size="md" />
        </Link>
        <div className="max-w-md space-y-6">
          <h1 className="font-heading text-4xl font-extrabold leading-tight">
            Launch your booking workspace in minutes.
          </h1>
          <ul className="space-y-3 text-sm text-white/85">
            {[
              "Dedicated public booking page for your business",
              "Real-time conflict prevention & staff scheduling",
              "Built-in CRM, payment tracking & analytics",
              "Multi-tenant isolation with role-based permissions",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A9D48F]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/60">
          © {new Date().getFullYear()} booq. All in One Booking System.
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center">
            <Link href="/" className="mb-4">
              <BooqLogo variant="full" size="sm" />
            </Link>
            <h2 className="font-heading text-2xl font-bold text-[#17251B]">
              Create your booq account
            </h2>
            <p className="mt-1 text-sm text-[#69766B]">
              Start organizing every booking in one place
            </p>
          </div>

          <div className="booq-card p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  type="text"
                  required
                  placeholder="Alex Rivera"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="alex@studio.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating account...
                  </>
                ) : (
                  <>
                    Get Started <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <p className="mt-4 text-center text-xs text-[#69766B]">
              By creating an account, you agree to our{" "}
              <Link href="/terms" className="text-[#245C35] hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-[#245C35] hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-[#69766B]">
            Already have an account?{" "}
            <Link
              href="/auth/sign-in"
              className="font-semibold text-[#245C35] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
