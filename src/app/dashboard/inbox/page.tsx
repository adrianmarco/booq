import { getActiveBusinessContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { InboxClient } from "@/components/dashboard/inbox-client";

export default async function InboxPage() {
  const ctx = await getActiveBusinessContext();
  const supabase = await createClient();
  const bid = ctx.activeBusiness.id;

  const { data: conversations } = await supabase
    .from("chat_conversations")
    .select(
      "*, messages:chat_messages(id, sender, content, created_at)"
    )
    .eq("business_id", bid)
    .order("updated_at", { ascending: false })
    .limit(100);

  const normalized = (conversations || []).map((c: any) => ({
    ...c,
    messages: Array.isArray(c.messages)
      ? [...c.messages].sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
      : [],
  }));

  return <InboxClient businessId={bid} initialConversations={normalized} />;
}
