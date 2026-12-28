import { MarketingLayout } from "@/components/marketing/marketing-layout";

export default function PrivacyPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-5 text-sm leading-relaxed text-[#69766B]">
        <h1 className="font-heading text-3xl font-extrabold text-[#17251B]">Privacy Policy</h1>
        <p>Effective Date: December 28, 2026</p>
        <p>
          booq collects only the information necessary to provide authentication, appointment scheduling, customer management, and transactional notifications.
        </p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">1. Data Isolation</h2>
        <p>
          Business records, customer contact details, appointments, and payment logs are isolated per business workspace using PostgreSQL Row Level Security. One business cannot access another business&apos;s customer records.
        </p>
        <h2 className="font-heading text-lg font-bold text-[#17251B]">2. Retention &amp; Deletion</h2>
        <p>
          Business owners may export or delete customer records and close their workspaces at any time. We never store raw payment card numbers or CVVs.
        </p>
      </div>
    </MarketingLayout>
  );
}
