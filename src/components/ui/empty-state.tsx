import Image from "next/image";
import * as React from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  showMascot?: boolean;
}

export function EmptyState({
  title,
  description,
  action,
  showMascot = true,
}: EmptyStateProps) {
  return (
    <div className="booq-stagger-item flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[#D4E6CA] bg-[#F7F9F6]/80 px-6 py-12 text-center">
      {showMascot && (
        <div className="mb-4 rounded-2xl bg-[#EAF2E6] p-3">
          <Image
            src="/images/booq-mascot.png"
            alt="booq mascot"
            width={48}
            height={48}
            className="object-contain"
          />
        </div>
      )}
      <h3 className="font-heading text-base font-bold text-[#17251B]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#69766B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
