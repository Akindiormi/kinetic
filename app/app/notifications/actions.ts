"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markNotificationReadAction(formData: FormData) {
  const id = String(formData.get("notification_id") ?? "");
  const href = String(formData.get("href") ?? "/app/notifications");
  if (!id) redirect("/app/notifications?result=invalid");
  const destination = href.startsWith("/app/") ? href : "/app/notifications";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.rpc("mark_member_notification_read", { p_notification_id: id });
  if (error) redirect("/app/notifications?result=error");
  revalidatePath("/app/notifications");
  redirect(destination);
}

export async function markAllNotificationsReadAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.rpc("mark_all_member_notifications_read");
  if (error) redirect("/app/notifications?result=error");
  revalidatePath("/app/notifications");
  redirect("/app/notifications?result=all-read");
}
