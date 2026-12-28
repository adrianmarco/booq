import Image from "next/image";
import { cn } from "@/lib/utils";

interface BooqLogoProps {
  variant?: "full" | "compact" | "mascot";
  tone?: "light" | "dark";
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BooqLogo({
  variant = "compact",
  tone = "dark",
  className,
  size = "md",
}: BooqLogoProps) {
  if (variant === "full") {
    const dim = size === "sm" ? 88 : size === "lg" ? 156 : 120;
    return (
      <div className={cn("inline-flex flex-col items-center", className)}>
        <Image
          src="/images/booq-logo.png"
          alt="booq — All in One Booking System"
          width={dim}
          height={dim}
          style={{ width: dim, height: "auto" }}
          className="object-contain mix-blend-multiply"
          priority
        />
      </div>
    );
  }

  if (variant === "mascot") {
    const dim = size === "sm" ? 28 : size === "lg" ? 64 : 40;
    return (
      <Image
        src="/images/booq-mascot.png"
        alt="booq mascot"
        width={dim}
        height={dim}
        className={cn("object-contain", className)}
        priority
      />
    );
  }

  // Compact horizontal wordmark + official squid mascot
  const imgSize = size === "sm" ? 28 : size === "lg" ? 40 : 34;
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="flex shrink-0 items-center justify-center rounded-lg bg-white/95 p-1 shadow-xs">
        <Image
          src="/images/booq-mascot.png"
          alt="booq"
          width={imgSize}
          height={imgSize}
          className="object-contain"
          priority
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-heading text-xl font-extrabold tracking-tight",
            tone === "light" ? "text-white" : "text-[#17251B]"
          )}
        >
          booq
        </span>
        <span
          className={cn(
            "text-[10px] font-medium tracking-wide",
            tone === "light" ? "text-[#A9D48F]" : "text-[#69766B]"
          )}
        >
          All in One Booking
        </span>
      </div>
    </div>
  );
}
