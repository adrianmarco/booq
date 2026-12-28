"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export function Badge({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors duration-200",
        className
      )}
      {...props}
    />
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "md",
}: ModalProps) {
  const [rendered, setRendered] = React.useState(open);
  const [closing, setClosing] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const t = setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 170);
      return () => clearTimeout(t);
    }
  }, [open, rendered]);

  if (!rendered || typeof document === "undefined") return null;

  const widthClass =
    maxWidth === "sm"
      ? "max-w-md"
      : maxWidth === "lg"
      ? "max-w-2xl"
      : maxWidth === "xl"
      ? "max-w-4xl"
      : "max-w-lg";

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center bg-[#17251B]/55 p-4 backdrop-blur-sm",
        closing ? "booq-modal-backdrop-exit" : "booq-modal-backdrop"
      )}
      onClick={onClose}
    >
      <div
        className={cn(
          "relative max-h-[90vh] w-full overflow-y-auto rounded-[14px] border border-[#E3E9E1] bg-white p-6 shadow-2xl",
          closing ? "booq-modal-panel-exit" : "booq-modal-panel",
          widthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E3E9E1] pb-4 mb-5">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#17251B]">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-[#69766B]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#69766B] hover:bg-[#F0F4EE] hover:text-[#17251B] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
