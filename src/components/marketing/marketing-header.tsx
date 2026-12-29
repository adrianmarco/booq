"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BooqLogo } from "@/components/brand/booq-logo";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/solutions", label: "Solutions" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
];

export function MarketingHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E3E9E1] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:px-6">
        <Link href="/" className="booq-logo-enter shrink-0" onClick={() => setOpen(false)}>
          <BooqLogo variant="compact" size="sm" />
        </Link>

        <nav className="booq-nav-enter hidden items-center gap-6 text-sm font-medium text-[#69766B] md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="hover:text-[#17251B] transition-colors duration-200"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="booq-nav-enter flex items-center gap-1.5 sm:gap-2.5">
          <Link href="/auth/sign-in">
            <Button variant="ghost" size="sm" className="px-2 sm:px-3">
              Sign In
            </Button>
          </Link>
          <Link href="/auth/sign-up">
            <Button size="sm" className="px-2.5 sm:px-3.5">
              Get Started
            </Button>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E9E1] text-[#17251B] hover:bg-[#F7F9F6] md:hidden cursor-pointer"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {open && (
        <div className="booq-dropdown-in border-t border-[#E3E9E1] bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col space-y-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-[9px] px-3 py-2.5 text-sm font-medium text-[#17251B] hover:bg-[#F7F9F6]"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
