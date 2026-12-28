"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  X,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/modal";

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  optional?: boolean;
  href: string;
  actionLabel: string;
  external?: boolean;
}

export function OnboardingChecklist({
  businessId,
  items,
  initialDismissed,
  initialCollapsed,
}: {
  businessId: string;
  items: ChecklistItem[];
  initialDismissed: boolean;
  initialCollapsed: boolean;
}) {
  const [dismissed, setDismissed] = useState(initialDismissed);
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const requiredItems = items.filter((i) => !i.optional);
  const completedCount = items.filter((i) => i.completed).length;
  const requiredComplete = requiredItems.every((i) => i.completed);
  const pct = Math.round((completedCount / items.length) * 100);

  async function persistState(next: {
    is_dismissed?: boolean;
    is_collapsed?: boolean;
  }) {
    const supabase = createClient();
    await supabase.from("onboarding_checklist_state").upsert(
      {
        business_id: businessId,
        is_dismissed: next.is_dismissed ?? dismissed,
        is_collapsed: next.is_collapsed ?? collapsed,
        ...(next.is_dismissed ? { dismissed_at: new Date().toISOString() } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id" }
    );
  }

  if (dismissed) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            setDismissed(false);
            persistState({ is_dismissed: false });
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#A9D48F] bg-[#EAF2E6] px-3 py-1 text-xs font-semibold text-[#245C35] hover:bg-[#DCEBD4] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" /> Show setup checklist ({pct}%)
        </button>
      </div>
    );
  }

  return (
    <Card className="border-[#A9D48F] bg-white">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-heading text-lg font-extrabold text-[#17251B]">
                Complete your booq setup
              </h2>
              <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]">
                {pct}% complete
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#69766B]">
              Finish these steps to get the most out of your booking workspace.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const next = !collapsed;
                setCollapsed(next);
                persistState({ is_collapsed: next });
              }}
            >
              {collapsed ? (
                <>
                  Expand <ChevronDown className="h-4 w-4" />
                </>
              ) : (
                <>
                  Collapse <ChevronUp className="h-4 w-4" />
                </>
              )}
            </Button>
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                persistState({ is_dismissed: true });
                toast.info("Checklist hidden. You can reopen it anytime from Overview.");
              }}
              className="rounded-lg p-1.5 text-[#69766B] hover:bg-[#F0F4EE] hover:text-[#17251B] cursor-pointer"
              aria-label="Dismiss checklist"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF2E6]">
          <div
            className="h-full rounded-full bg-[#78B957] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${pct}%` }}
          />
        </div>

        {requiredComplete && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#A9D48F] bg-[#EAF2E6] px-4 py-3 text-xs text-[#245C35]">
            <span className="font-semibold">
              All essential setup steps are complete! Your workspace is ready for bookings.
            </span>
            <Button
              size="sm"
              variant="forest"
              onClick={() => {
                setDismissed(true);
                persistState({ is_dismissed: true });
              }}
            >
              Dismiss Checklist
            </Button>
          </div>
        )}

        {!collapsed && (
          <div className="grid gap-2 sm:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 transition-colors ${
                  item.completed
                    ? "border-[#E3E9E1] bg-[#F7F9F6]/70"
                    : "border-[#E3E9E1] bg-white hover:border-[#A9D48F]"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#78B957]" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#CFD9CC]" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`truncate text-xs font-semibold ${
                        item.completed
                          ? "text-[#69766B] line-through"
                          : "text-[#17251B]"
                      }`}
                    >
                      {item.title}
                      {item.optional && (
                        <span className="ml-1.5 font-normal text-[#69766B]">
                          (Optional)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11px] text-[#69766B]">
                      {item.description}
                    </p>
                  </div>
                </div>

                {!item.completed &&
                  (item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#EAF2E6] px-2.5 py-1 text-[11px] font-semibold text-[#245C35] hover:bg-[#DCEBD4]"
                    >
                      {item.actionLabel} <ArrowRight className="h-3 w-3" />
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#EAF2E6] px-2.5 py-1 text-[11px] font-semibold text-[#245C35] hover:bg-[#DCEBD4]"
                    >
                      {item.actionLabel} <ArrowRight className="h-3 w-3" />
                    </Link>
                  ))}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
