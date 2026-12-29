"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ArrowRight, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { RollingText } from "@/components/motion/motion-primitives";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`,
        },
      });
      if (error) {
        toast.error(error.message);
        setGoogleLoading(false);
      }
    } catch {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Welcome back to booq!");
      router.push(nextUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#F3F7F0] px-6 py-16">
      {/* Moving Green Ambient Gradients */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Vibrant Botanical Green Orb (Top Left) */}
        <div
          className="booq-orb-a absolute -left-28 -top-28 h-[560px] w-[560px] rounded-full blur-[95px]"
          style={{
            background:
              "radial-gradient(circle, rgba(59, 154, 76, 0.44) 0%, rgba(120, 185, 87, 0.30) 48%, transparent 74%)",
          }}
        />
        {/* Fresh Booq Green Orb (Bottom Right) */}
        <div
          className="booq-orb-b absolute -bottom-32 -right-24 h-[580px] w-[580px] rounded-full blur-[100px]"
          style={{
            background:
              "radial-gradient(circle, rgba(120, 185, 87, 0.54) 0%, rgba(169, 212, 143, 0.38) 50%, transparent 75%)",
          }}
        />
        {/* Lush Leaf Green Orb (Bottom Left) */}
        <div
          className="booq-orb-c absolute -bottom-24 left-[12%] h-[480px] w-[480px] rounded-full blur-[100px]"
          style={{
            background:
              "radial-gradient(circle, rgba(75, 174, 84, 0.40) 0%, rgba(143, 208, 106, 0.28) 52%, transparent 75%)",
          }}
        />
        {/* Bright Spring Sage Orb (Top Right) */}
        <div
          className="booq-orb-d absolute right-[8%] top-[8%] h-[480px] w-[480px] rounded-full blur-[95px]"
          style={{
            background:
              "radial-gradient(circle, rgba(143, 208, 106, 0.52) 0%, rgba(169, 212, 143, 0.36) 50%, transparent 75%)",
          }}
        />
      </div>

      {/* Top-Left Back to Homepage Button */}
      <header className="absolute left-4 top-4 z-20 sm:left-10 sm:top-8">
        <Link
          href="/"
          className="inline-flex h-8 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#E3E9E1] bg-white/90 px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-[#17251B] shadow-xs backdrop-blur-xs transition-colors duration-200 hover:border-[#A9D48F] hover:bg-[#EAF2E6] hover:text-[#245C35]"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          Back to homepage
        </Link>
      </header>

      {/* Dead-Centered Sign In Content */}
      <main className="relative z-10 flex w-full max-w-[460px] flex-col items-center">
        <div className="mb-[26px] w-full text-center">
          <RollingText
            as="h1"
            tier="heading"
            lines={["Sign in to your workspace"]}
            className="font-heading text-[30px] font-bold leading-tight tracking-tight text-[#17251B]"
          />
          <p className="mt-[8px] text-[15px] text-[#69766B]">
            Enter your email and password to continue
          </p>
        </div>

        <div className="w-full rounded-[14px] border border-[#E3E9E1]/90 bg-white/95 p-6 shadow-[0_8px_30px_rgba(23,37,27,0.06)] backdrop-blur-xs sm:p-[32px]">
          <form onSubmit={handleSubmit} className="space-y-[18px]">
            <div>
              <Label
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-semibold text-[#17251B]"
              >
                Email address
              </Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@business.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-[46px] rounded-[8px] border-[#E3E9E1] bg-white focus:border-[#78B957] focus:ring-2 focus:ring-[#78B957]/20"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label
                  htmlFor="password"
                  className="mb-0 text-[13px] font-semibold text-[#17251B]"
                >
                  Password
                </Label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-medium text-[#245C35] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-[46px] rounded-[8px] border-[#E3E9E1] bg-white focus:border-[#78B957] focus:ring-2 focus:ring-[#78B957]/20"
              />
            </div>

            <Button
              type="submit"
              className="h-[48px] w-full rounded-[8px] bg-[#78B957] text-[15px] font-semibold hover:bg-[#659F49]"
              size="lg"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#E3E9E1]" />
            <span className="text-xs font-medium text-[#69766B]">or</span>
            <span className="h-px flex-1 bg-[#E3E9E1]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="inline-flex h-[46px] w-full items-center justify-center gap-3 rounded-[8px] border border-[#E3E9E1] bg-white px-4 text-sm font-semibold text-[#17251B] shadow-2xs transition-colors duration-200 hover:border-[#CFD9CC] hover:bg-[#F7F9F6] disabled:opacity-50 cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Continue with Google
          </button>
        </div>

        <p className="mt-[24px] text-center text-sm text-[#69766B]">
          New to booq?{" "}
          <Link
            href="/auth/sign-up"
            className="font-semibold text-[#245C35] hover:underline"
          >
            Create your account
          </Link>
        </p>

        <p className="mt-5 text-center text-[13px] text-[#69766B]">
          © {new Date().getFullYear()} booq. All in One Booking System.
        </p>
      </main>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F9F6]" />}>
      <SignInForm />
    </Suspense>
  );
}
