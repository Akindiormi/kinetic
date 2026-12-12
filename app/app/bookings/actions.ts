"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function cancelBookingAction(formData: FormData) {
  const sessionId = String(formData.get("session_id") ?? "");
  if (!sessionId) redirect("/app/bookings?result=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.rpc("cancel_class_booking", { p_session_id: sessionId });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("cutoff")) redirect("/app/bookings?result=cutoff");
    if (msg.includes("cannot be cancelled")) redirect("/app/bookings?result=not-cancellable");
    redirect("/app/bookings?result=error");
  }
  revalidatePath("/app/bookings");
  revalidatePath("/app/classes");
  redirect("/app/bookings?result=cancelled");
}
