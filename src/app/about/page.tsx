import { MarketingLayout } from "@/components/marketing/marketing-layout";

export default function AboutPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-6">
        <h1 className="font-heading text-4xl font-extrabold text-[#17251B]">About booq</h1>
        <p className="text-base leading-relaxed text-[#69766B]">
          booq is an All in One Booking System built to eliminate the friction of managing appointments through scattered chat messages, spreadsheets, and disconnected tools.
        </p>
        <p className="text-base leading-relaxed text-[#69766B]">
          Our core promise is simple: <strong>One platform. Every booking. Everything organized.</strong> From solo consultants to multi-staff clinics and salons, booq gives every business a dedicated, isolated workspace and a polished customer booking experience.
        </p>
      </div>
    </MarketingLayout>
  );
}
