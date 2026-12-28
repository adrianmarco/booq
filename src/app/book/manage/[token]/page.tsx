import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ManageBookingClient } from "@/components/booking/manage-booking-client";

export default async function ManagePublicBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  const { data } = await supabase.rpc("get_public_booking_by_token", {
    p_token: token,
  });

  if (!data) {
    notFound();
  }

  return <ManageBookingClient token={token} initialBooking={data} />;
}
