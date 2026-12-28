import { MarketingLayout } from "@/components/marketing/marketing-layout";

export default function RefundPolicyPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-5 text-sm leading-relaxed text-[#69766B]">
        <h1 className="font-heading text-3xl font-extrabold text-[#17251B]">Refund Policy</h1>
        <p>Effective Date: December 28, 2026</p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">1. Platform Subscriptions</h2>
        <p>
          Paid booq SaaS subscriptions may be cancelled at any time before the next billing cycle. Refund requests for recent subscription charges may be submitted via Contact Support within 14 days of billing.
        </p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">2. Customer Appointment Refunds</h2>
        <p>
          Refunds for appointments booked through a business&apos;s public booq page are governed by that individual business&apos;s published cancellation and refund policy.
        </p>
      </div>
    </MarketingLayout>
  );
}
