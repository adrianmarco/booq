import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { AiReceptionistClient } from "@/components/dashboard/ai-receptionist-client";

export default async function AiReceptionistPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const [configRes, secretRes, convsRes] = await Promise.all([
    supabase
      .from("ai_receptionist_configs")
      .select("*")
      .eq("business_id", bid)
      .maybeSingle(),
    supabase
      .from("workspace_secrets")
      .select("key_hint, is_valid")
      .eq("business_id", bid)
      .eq("provider", "gemini")
      .maybeSingle(),
    supabase
      .from("chat_conversations")
      .select("id, visitor_id, status, booking_id, message_count, created_at")
      .eq("business_id", bid),
  ]);

  const conversations = convsRes.data || [];
  const totalConversations = conversations.length;
  const uniqueVisitors = new Set(conversations.map((c: any) => c.visitor_id)).size;
  const bookingsGenerated = conversations.filter((c: any) => Boolean(c.booking_id)).length;
  const humanHandoffs = conversations.filter((c: any) => c.status === "needs_human").length;
  const conversionRate =
    totalConversations > 0
      ? Math.round((bookingsGenerated / totalConversations) * 100)
      : 0;

  return (
    <AiReceptionistClient
      business={ctx.activeBusiness}
      initialConfig={configRes.data}
      geminiConnected={Boolean(secretRes.data?.is_valid)}
      geminiHint={secretRes.data?.key_hint || null}
      analytics={{
        totalConversations,
        uniqueVisitors,
        bookingsGenerated,
        humanHandoffs,
        conversionRate,
      }}
    />
  );
}
