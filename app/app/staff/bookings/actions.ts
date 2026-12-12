"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function decideBookingAction(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!bookingId || !["confirm", "reject"].includes(decision)) {
    redirect("/app/staff/bookings?result=invalid");
  }
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management", "reception", "trainer"])) redirect("/app");
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_class_booking", {
    p_booking_id: bookingId,
    p_decision: decision,
  });
  if (error) redirect("/app/staff/bookings?result=error");
  revalidatePath("/app/staff/bookings");
  revalidatePath("/app/bookings");
  redirect("/app/staff/bookings?result=updated");
}
