import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78B957] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#78B957] text-white hover:bg-[#68A847] shadow-xs active:scale-[0.99]",
        forest:
          "bg-[#245C35] text-white hover:bg-[#1B4628] shadow-xs active:scale-[0.99]",
        secondary:
          "bg-[#EAF2E6] text-[#245C35] hover:bg-[#DCEBD4] border border-[#D4E6CA]",
        outline:
          "bg-white text-[#17251B] border border-[#E3E9E1] hover:bg-[#F7F9F6] hover:border-[#CFD9CC]",
        ghost: "text-[#17251B] hover:bg-[#F0F4EE]",
        danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-xs",
      },
      size: {
        sm: "min-h-[34px] h-8 sm:h-8 px-2.5 sm:px-3 text-xs",
        md: "h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm",
        lg: "h-10 sm:h-11 px-4 sm:px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
