import { MarketingLayout } from "@/components/marketing/marketing-layout";

export default function TermsPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-5 text-sm leading-relaxed text-[#69766B]">
        <h1 className="font-heading text-3xl font-extrabold text-[#17251B]">Terms of Service</h1>
        <p>Effective Date: December 28, 2026</p>
        <p>
          By creating an account or using booq (&quot;the Platform&quot;), you agree to operate your business workspace lawfully, maintain the confidentiality of your login credentials, and honor the booking and cancellation policies you publish to your customers.
        </p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">1. Multi-Tenant Workspaces</h2>
        <p>
          Each registered business is responsible for the accuracy of its services, pricing, availability, and staff permissions. Platform administrators reserve the right to suspend accounts engaged in abuse or unauthorized activity.
        </p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">2. Customer Bookings</h2>
        <p>
          booq provides the scheduling and management infrastructure between businesses and their customers. Individual businesses remain solely responsible for delivering booked services.
        </p>
      </div>
    </MarketingLayout>
  );
}
