import Link from "next/link";
import { BooqLogo } from "@/components/brand/booq-logo";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { ScrollReveal } from "@/components/motion/motion-primitives";

export function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9F6]">
      <MarketingHeader />

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#E3E9E1] bg-[#245C35] text-white">
        <ScrollReveal className="mx-auto max-w-6xl px-4 py-12 sm:px-6" durationMs={600}>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <BooqLogo variant="compact" tone="light" size="sm" />
              <p className="text-xs leading-relaxed text-white/75">
                One platform. Every booking. Everything organized. Built for
                appointment-based businesses of every size.
              </p>
            </div>

            <div>
              <p className="mb-3 font-heading text-xs font-bold uppercase tracking-wider text-[#A9D48F]">
                Product
              </p>
              <ul className="space-y-2 text-xs text-white/80">
                <li><Link href="/features" className="hover:text-white">Features</Link></li>
                <li><Link href="/solutions" className="hover:text-white">Solutions</Link></li>
                <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
                <li><Link href="/auth/sign-up" className="hover:text-white">Create Workspace</Link></li>
              </ul>
            </div>

            <div>
              <p className="mb-3 font-heading text-xs font-bold uppercase tracking-wider text-[#A9D48F]">
                Company &amp; Support
              </p>
              <ul className="space-y-2 text-xs text-white/80">
                <li><Link href="/about" className="hover:text-white">About booq</Link></li>
                <li><Link href="/help" className="hover:text-white">Help Center</Link></li>
                <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
              </ul>
            </div>

            <div>
              <p className="mb-3 font-heading text-xs font-bold uppercase tracking-wider text-[#A9D48F]">
                Legal
              </p>
              <ul className="space-y-2 text-xs text-white/80">
                <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
                <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link href="/refund-policy" className="hover:text-white">Refund Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6 flex flex-col justify-between gap-2 text-xs text-white/60 sm:flex-row">
            <span>© {new Date().getFullYear()} booq. All in One Booking System.</span>
            <span>All rights reserved.</span>
          </div>
        </ScrollReveal>
      </footer>
    </div>
  );
}
