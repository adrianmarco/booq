"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/modal";
import { RollingText } from "@/components/motion/motion-primitives";

export function SupportClient({
  businessId,
  userId,
  initialTickets,
}: {
  businessId: string;
  userId: string;
  initialTickets: any[];
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("general");
  const [priority, setPriority] = useState("normal");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSending(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("support_tickets")
        .insert({
          business_id: businessId,
          user_id: userId,
          subject: subject.trim(),
          category,
          priority,
          message: message.trim(),
        })
        .select("*")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setTickets((prev) => [data, ...prev]);
      setSubject("");
      setMessage("");
      toast.success("Support request submitted!");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <RollingText
          as="h1"
          tier="heading"
          text="Contact Support"
          className="font-heading text-2xl font-extrabold text-[#17251B]"
        />
        <p className="text-sm text-[#69766B]">
          Submit a ticket directly to the booq platform support team.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>New Support Request</CardTitle>
            <CardDescription>We log every request for fast follow-up</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Subject *</Label>
                <Input
                  required
                  placeholder="How can we help?"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Category</Label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="general">General</option>
                    <option value="bookings">Bookings &amp; Calendar</option>
                    <option value="billing">Billing &amp; Plan</option>
                    <option value="integrations">Integrations</option>
                    <option value="bug">Technical Issue</option>
                  </Select>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Message *</Label>
                <Textarea
                  required
                  placeholder="Describe your question or issue in detail..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={sending}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit Ticket
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your Support Tickets</CardTitle>
            <CardDescription>{tickets.length} submitted</CardDescription>
          </CardHeader>
          <CardContent>
            {tickets.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#69766B]">
                No support tickets yet.
              </p>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-[10px] border border-[#E3E9E1] bg-[#F7F9F6] p-3.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#17251B]">{t.subject}</p>
                      <Badge className="bg-[#EAF2E6] border-[#A9D48F] text-[#245C35] capitalize">
                        {t.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="text-[#69766B]">{t.message}</p>
                    <p className="text-[11px] text-[#69766B]">
                      {new Date(t.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
