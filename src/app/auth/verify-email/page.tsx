"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email");

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9F6] px-6 py-12">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="mb-6 inline-block">
          <BooqLogo variant="full" size="sm" />
        </Link>
        <div className="booq-card p-8 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF2E6] text-[#245C35]">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#17251B]">
            Verify your email
          </h1>
          <p className="text-sm text-[#69766B]">
            We sent a verification link to{" "}
            <strong className="text-[#17251B]">{email || "your inbox"}</strong>.
            Click the link to activate your booq account and begin onboarding.
          </p>
          <div className="pt-2">
            <Link href="/auth/sign-in">
              <Button variant="outline" className="w-full">
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F9F6]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
