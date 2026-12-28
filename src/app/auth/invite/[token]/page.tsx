"use client";

import { useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";

export default function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleAccept() {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push(`/auth/sign-in?next=${encodeURIComponent(`/auth/invite/${token}`)}`);
        return;
      }

      const { error } = await supabase.rpc("accept_staff_invite", {
        p_token: token,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Invitation accepted! Welcome to the team.");
      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9F6] px-6 py-12">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="mb-6 inline-block">
          <BooqLogo variant="full" size="sm" />
        </Link>
        <div className="booq-card p-8 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF2E6] text-[#245C35]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#17251B]">
            Team Invitation
          </h1>
          <p className="text-sm text-[#69766B]">
            You have been invited to join a business workspace on booq. Accept
            below to access your assigned schedule and bookings.
          </p>
          <Button
            onClick={handleAccept}
            className="w-full"
            size="lg"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Accepting...
              </>
            ) : (
              "Accept Invitation"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
