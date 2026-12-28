import Link from "next/link";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "@/components/motion/motion-primitives";

export function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9F6]">
      <header className="sticky top-0 z-30 border-b border-[#E3E9E1] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="booq-logo-enter">
            <BooqLogo variant="compact" size="sm" />
          </Link>

          <nav className="booq-nav-enter hidden items-center gap-6 text-sm font-medium text-[#69766B] md:flex">
            <Link href="/features" className="hover:text-[#17251B] transition-colors duration-200">
              Features
            </Link>
            <Link href="/solutions" className="hover:text-[#17251B] transition-colors duration-200">
              Solutions
            </Link>
            <Link href="/pricing" className="hover:text-[#17251B] transition-colors duration-200">
              Pricing
            </Link>
            <Link href="/about" className="hover:text-[#17251B] transition-colors duration-200">
              About
            </Link>
            <Link href="/help" className="hover:text-[#17251B] transition-colors duration-200">
              Help
            </Link>
          </nav>

          <div className="booq-nav-enter flex items-center gap-2.5">
            <Link href="/auth/sign-in">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/auth/sign-up">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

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
