"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
    <div className="flex min-h-screen bg-[#F7F9F6]">
      {/* Left Brand Panel */}
      <div className="hidden w-[44%] flex-col justify-between bg-[#245C35] p-12 text-white lg:flex">
        <Link href="/">
          <BooqLogo variant="compact" tone="light" size="md" />
        </Link>
        <div className="max-w-md space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-[#A9D48F]">
            One platform. Every booking. Everything organized.
          </div>
          <h1 className="font-heading text-4xl font-extrabold leading-tight">
            Every booking. One beautiful workspace.
          </h1>
          <p className="text-sm leading-relaxed text-white/80">
            Manage appointments, customers, staff schedules, payments, and your
            public booking page from one clean, dependable platform.
          </p>
        </div>
        <p className="text-xs text-white/60">
          © {new Date().getFullYear()} booq. All in One Booking System.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center">
            <Link href="/" className="mb-4">
              <BooqLogo variant="full" size="sm" />
            </Link>
            <h2 className="font-heading text-2xl font-bold text-[#17251B]">
              Sign in to your workspace
            </h2>
            <p className="mt-1 text-sm text-[#69766B]">
              Enter your email and password to continue
            </p>
          </div>

          <div className="booq-card p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@business.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <Label htmlFor="password" className="mb-0">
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
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                  </>
                ) : (
                  <>
                    Sign In <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-[#69766B]">
            New to booq?{" "}
            <Link
              href="/auth/sign-up"
              className="font-semibold text-[#245C35] hover:underline"
            >
              Create your account
            </Link>
          </p>
        </div>
      </div>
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
