import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyPaddleWebhookSignature } from "@/lib/paddle";

function mapPaddleStatus(status?: string): string {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "paused":
      return "cancelled";
    default:
      return "active";
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("paddle-signature");

  if (!verifyPaddleWebhookSignature(rawBody, sig)) {
    return NextResponse.json(
      { error: "Invalid Paddle webhook signature" },
      { status: 401 }
    );
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventId = String(event.event_id || "");
  const eventType = String(event.event_type || "");
  const data = event.data || {};
  const customData = data.custom_data || {};
  const firstItem = Array.isArray(data.items) ? data.items[0] : null;

  const businessId =
    typeof customData.business_id === "string" ? customData.business_id : null;
  const planSlug =
    typeof customData.plan_slug === "string" ? customData.plan_slug : null;

  const paddleSubscriptionId =
    eventType.startsWith("subscription.")
      ? data.id || null
      : data.subscription_id || null;
  const paddleCustomerId = data.customer_id || null;
  const paddlePriceId = firstItem?.price?.id || null;

  const amountCents = data?.details?.totals?.total
    ? Number(data.details.totals.total)
    : null;
  const currency = data?.currency_code || null;

  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_paddle_webhook_event", {
    p_event_id: eventId,
    p_event_type: eventType,
    p_business_id: businessId,
    p_plan_slug: planSlug,
    p_paddle_subscription_id: paddleSubscriptionId,
    p_paddle_customer_id: paddleCustomerId,
    p_paddle_price_id: paddlePriceId,
    p_status: data.status ? mapPaddleStatus(data.status) : null,
    p_period_start: data?.current_billing_period?.starts_at || null,
    p_period_end: data?.current_billing_period?.ends_at || null,
    p_amount_cents: amountCents,
    p_currency: currency,
    p_invoice_url: data?.checkout?.url || null,
    p_payload: event,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
