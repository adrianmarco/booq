"use client";

import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/utils";

interface RollingNumberProps {
  value: number;
  format?: "integer" | "percent" | "currency";
  currency?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Clean, smooth fade-in with slight upward reveal for numeric metrics.
 */
export function RollingNumber({
  value,
  format = "integer",
  currency = "USD",
  durationMs = 420,
  className,
}: RollingNumberProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  let formatted: string;
  if (format === "currency") {
    formatted = formatCurrency(value, currency);
  } else if (format === "percent") {
    formatted = `${value}%`;
  } else {
    formatted = value.toLocaleString("en-US");
  }

  return (
    <span
      className={className}
      style={{
        display: "inline-block",
        opacity: visible ? 1 : 0,
        transform: visible ? "translate3d(0, 0, 0)" : "translate3d(0, 8px, 0)",
        transitionProperty: "opacity, transform",
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {formatted}
    </span>
  );
}
