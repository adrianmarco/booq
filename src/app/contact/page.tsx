import Link from "next/link";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ContactPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-6">
        <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">Contact Us</h1>
        <p className="text-base text-[#69766B]">
          Have questions about setting up booq for your business? Existing users can submit a tracked support ticket directly inside their dashboard.
        </p>
        <Card>
          <CardContent className="p-6 space-y-4">
            <p className="text-sm text-[#17251B]">
              <strong>Support Email:</strong> support@booq.com
            </p>
            <div className="flex gap-3">
              <Link href="/dashboard/support">
                <Button>Open Dashboard Support</Button>
              </Link>
              <Link href="/help">
                <Button variant="outline">Browse Help Center</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </MarketingLayout>
  );
}
