"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Send, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingText } from "@/components/motion/motion-primitives";

export function InboxClient({
  businessId,
  initialConversations,
}: {
  businessId: string;
  initialConversations: any[];
}) {
  const [convs, setConvs] = useState(initialConversations);
  const [filter, setFilter] = useState<"all" | "needs_human" | "booked">("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialConversations[0]?.id || null
  );
  const [replyText, setReplyText] = useState("");

  const filtered = convs.filter((c) =>
    filter === "all" ? true : c.status === filter
  );
  const selected = convs.find((c) => c.id === selectedId) || null;

  async function sendStaffReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({
        business_id: businessId,
        conversation_id: selected.id,
        sender: "staff",
        content: replyText.trim(),
      })
      .select("*")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setConvs((prev) =>
      prev.map((c) =>
        c.id === selected.id
          ? { ...c, messages: [...(c.messages || []), data] }
          : c
      )
    );
    setReplyText("");
    toast.success("Staff note/reply recorded");
  }

  async function markResolved(convId: string) {
    const supabase = createClient();
    await supabase
      .from("chat_conversations")
      .update({ status: "resolved" })
      .eq("id", convId);
    setConvs((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, status: "resolved" } : c))
    );
    toast.success("Conversation marked resolved");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Conversations & Inbox"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Review AI receptionist conversations, bookings, and human handoff inquiries.
          </p>
        </div>

        <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-white p-0.5 text-xs">
          {(
            [
              { id: "all", label: "All" },
              { id: "needs_human", label: "Needs Human" },
              { id: "booked", label: "Booked" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-[7px] px-3 py-1.5 font-semibold cursor-pointer ${
                filter === f.id
                  ? "bg-[#245C35] text-white"
                  : "text-[#69766B] hover:text-[#17251B]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="When website visitors chat with your AI Receptionist, their conversations and handoff requests will appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Conversation List */}
          <Card className="lg:col-span-1">
            <CardContent className="divide-y divide-[#E3E9E1] p-0">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`flex w-full flex-col gap-1 p-4 text-left transition-colors cursor-pointer ${
                    selectedId === c.id ? "bg-[#EAF2E6]/60" : "hover:bg-[#F7F9F6]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-[#17251B]">
                      {c.visitor_name || "Website Visitor"}
                    </span>
                    <Badge
                      className={
                        c.status === "needs_human"
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : c.status === "booked"
                          ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                          : "bg-slate-100 border-slate-200 text-slate-600"
                      }
                    >
                      {String(c.status).replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-[#69766B]">{c.summary}</p>
                  <p className="text-[11px] text-[#69766B]">
                    {new Date(c.updated_at).toLocaleString()}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Transcript Panel */}
          <Card className="lg:col-span-2">
            <CardContent className="flex h-[520px] flex-col justify-between p-5">
              {selected ? (
                <>
                  <div className="flex items-center justify-between border-b border-[#E3E9E1] pb-3">
                    <div>
                      <p className="font-heading text-base font-bold text-[#17251B]">
                        {selected.visitor_name || "Website Visitor"}
                      </p>
                      <p className="text-xs text-[#69766B]">
                        {selected.visitor_email || "No email captured"}{" "}
                        {selected.visitor_phone ? `· ${selected.visitor_phone}` : ""}
                      </p>
                    </div>
                    {selected.status !== "resolved" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => markResolved(selected.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                      </Button>
                    )}
                  </div>

                  <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
                    {(selected.messages || []).map((m: any) => (
                      <div
                        key={m.id}
                        className={`flex ${
                          m.sender === "visitor" ? "justify-start" : "justify-end"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-xs leading-relaxed ${
                            m.sender === "visitor"
                              ? "border border-[#E3E9E1] bg-[#F7F9F6] text-[#17251B]"
                              : m.sender === "staff"
                              ? "bg-[#245C35] text-white"
                              : "bg-[#EAF2E6] text-[#17251B]"
                          }`}
                        >
                          <p className="mb-1 text-[10px] font-bold uppercase opacity-70">
                            {m.sender}
                          </p>
                          {m.content}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={sendStaffReply} className="flex gap-2 border-t border-[#E3E9E1] pt-3">
                    <Input
                      placeholder="Log a follow-up reply..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                    <Button type="submit" disabled={!replyText.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-[#69766B]">
                  <MessageSquare className="mr-2 h-4 w-4" /> Select a conversation
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
