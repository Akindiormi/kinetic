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
  revalidatePath("/app/staff/bookings");
  redirect("/app/bookings?result=cancelled");
}

export async function acceptWaitlistOfferAction(formData: FormData) {
  const sessionId = String(formData.get("session_id") ?? "");
  if (!sessionId) redirect("/app/bookings?result=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("accept_waitlist_offer", { p_session_id: sessionId });
  if (error) redirect("/app/bookings?result=offer-error");
  const result = (data as { result?: string } | null)?.result;
  revalidatePath("/app/bookings");
  revalidatePath("/app/classes");
  revalidatePath("/app/staff/bookings");
  if (result === "confirmed") redirect("/app/bookings?result=offer-accepted");
  if (result === "requested") redirect("/app/bookings?result=offer-requested");
  if (result === "offer_expired") redirect("/app/bookings?result=offer-expired");
  if (result === "place_unavailable" || result === "session_unavailable") redirect("/app/bookings?result=offer-unavailable");
  redirect("/app/bookings?result=offer-invalid");
}

export async function declineWaitlistOfferAction(formData: FormData) {
  const sessionId = String(formData.get("session_id") ?? "");
  if (!sessionId) redirect("/app/bookings?result=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("decline_waitlist_offer", { p_session_id: sessionId });
  if (error) redirect("/app/bookings?result=offer-error");
  revalidatePath("/app/bookings");
  revalidatePath("/app/classes");
  revalidatePath("/app/staff/bookings");
  const result = (data as { result?: string } | null)?.result;
  if (result === "offer_expired") redirect("/app/bookings?result=offer-expired");
  if (result === "session_unavailable") redirect("/app/bookings?result=offer-unavailable");
  if (result === "declined") redirect("/app/bookings?result=offer-declined");
  redirect("/app/bookings?result=offer-invalid");
}
