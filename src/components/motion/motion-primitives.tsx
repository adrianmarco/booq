"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

function useInViewOnce(threshold = 0.12) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

const TIER_DEFAULTS = {
  hero: { durationMs: 650 },
  heading: { durationMs: 500 },
  small: { durationMs: 400 },
} as const;

interface RollingTextProps {
  lines?: string[];
  text?: string;
  as?: "h1" | "h2" | "h3" | "p";
  tier?: "hero" | "heading" | "small";
  className?: string;
  delayMs?: number;
  staggerMs?: number;
  durationMs?: number;
  triggerOnScroll?: boolean;
}

/**
 * Clean, smooth fade-in with slight upward movement for headings and titles.
 */
export function RollingText({
  lines,
  text,
  as: Tag = "h1",
  tier = "heading",
  className,
  delayMs = 0,
  durationMs,
  triggerOnScroll = false,
}: RollingTextProps) {
  const preset = TIER_DEFAULTS[tier];
  const resolvedDuration = durationMs ?? preset.durationMs;

  const { ref, visible } = useInViewOnce(0.15);
  const [mounted, setMounted] = useState(false);

  const resolvedLines = lines && lines.length > 0 ? lines : [text || ""];

  useEffect(() => {
    if (!triggerOnScroll) {
      const id = requestAnimationFrame(() => setMounted(true));
      return () => cancelAnimationFrame(id);
    }
  }, [triggerOnScroll]);

  const active = triggerOnScroll ? visible : mounted;

  return (
    <div ref={triggerOnScroll ? ref : undefined}>
      <Tag
        className={className}
        style={{
          opacity: active ? 1 : 0,
          transform: active
            ? "translate3d(0, 0, 0)"
            : "translate3d(0, 12px, 0)",
          transitionProperty: "opacity, transform",
          transitionDuration: `${resolvedDuration}ms`,
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          transitionDelay: `${delayMs}ms`,
        }}
      >
        {resolvedLines.map((line, i) => (
          <span key={i} className="block">
            {line}
          </span>
        ))}
      </Tag>
    </div>
  );
}

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  durationMs?: number;
  variant?: "up" | "scale" | "fade";
  immediate?: boolean;
}

/**
 * Smooth single-fire viewport reveal (animates once when entering viewport).
 */
export function ScrollReveal({
  children,
  className,
  delayMs = 0,
  durationMs = 520,
  variant = "up",
  immediate = false,
}: ScrollRevealProps) {
  const { ref, visible } = useInViewOnce(0.1);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (immediate) {
      const id = requestAnimationFrame(() => setMounted(true));
      return () => cancelAnimationFrame(id);
    }
  }, [immediate]);

  const active = immediate ? mounted : visible;

  const hiddenTransform =
    variant === "scale"
      ? "translate3d(0, 12px, 0) scale(0.97)"
      : variant === "up"
      ? "translate3d(0, 18px, 0)"
      : "translate3d(0, 0, 0)";

  return (
    <div
      ref={immediate ? undefined : ref}
      className={cn("will-change-transform", className)}
      style={{
        opacity: active ? 1 : 0,
        transform: active ? "translate3d(0, 0, 0) scale(1)" : hiddenTransform,
        transitionProperty: "transform, opacity",
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        transitionDelay: `${delayMs}ms`,
      }}
    >
      {children}
    </div>
  );
}

export function FaqAccordion({
  items,
}: {
  items: Array<{ q: string; a: string }>;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="booq-card overflow-hidden transition-colors duration-200 hover:border-[#CFD9CC]"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer"
            >
              <span className="font-heading text-base font-bold text-[#17251B]">
                {item.q}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-[#245C35] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isOpen && "rotate-180"
                )}
              />
            </button>
            <div
              className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                gridTemplateRows: isOpen ? "1fr" : "0fr",
                opacity: isOpen ? 1 : 0,
              }}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-sm leading-relaxed text-[#69766B]">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
