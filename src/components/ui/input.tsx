import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[9px] border border-[#E3E9E1] bg-white px-3.5 py-2 text-sm text-[#17251B] placeholder:text-[#69766B]/70 transition-colors focus:border-[#78B957] focus:outline-none focus:ring-2 focus:ring-[#78B957]/20 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[88px] w-full rounded-[9px] border border-[#E3E9E1] bg-white px-3.5 py-2.5 text-sm text-[#17251B] placeholder:text-[#69766B]/70 transition-colors focus:border-[#78B957] focus:outline-none focus:ring-2 focus:ring-[#78B957]/20 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[9px] border border-[#E3E9E1] bg-white px-3 py-2 text-sm text-[#17251B] transition-colors focus:border-[#78B957] focus:outline-none focus:ring-2 focus:ring-[#78B957]/20 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Select.displayName = "Select";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("block text-xs font-semibold text-[#17251B] mb-1.5", className)}
      {...props}
    />
  );
}
