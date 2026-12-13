"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function saveNotificationPreferencesAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const emailEnabled = formData.get("email_enabled") === "on";
  const smsEnabled = formData.get("sms_enabled") === "on";
  const { data: profile } = await supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle();
  if (smsEnabled && !profile?.phone?.trim()) redirect("/app/preferences/notifications?result=phone_required");

  const [{ data: previous }, { data: latestSmsConsent }] = await Promise.all([
    supabase.from("member_notification_preferences").select("email_enabled,sms_enabled").eq("user_id", user.id).maybeSingle(),
    supabase.from("consents").select("granted,withdrawn_at").eq("user_id", user.id).eq("consent_type", "sms_notifications").order("recorded_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const { error } = await supabase.from("member_notification_preferences").upsert({
    user_id: user.id,
    email_enabled: emailEnabled,
    sms_enabled: smsEnabled,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) redirect("/app/preferences/notifications?result=error");

  const wasSmsConsented = Boolean(latestSmsConsent?.granted && !latestSmsConsent.withdrawn_at);
  if (smsEnabled !== wasSmsConsented) {
    const { error: consentError } = await supabase.from("consents").insert({
      user_id: user.id,
      consent_type: "sms_notifications",
      granted: smsEnabled,
      policy_version: "2026-12-13",
      source: "member_notification_preferences",
      withdrawn_at: smsEnabled ? null : new Date().toISOString(),
    });
    if (consentError) {
      await supabase.from("member_notification_preferences").upsert({
        user_id: user.id,
        email_enabled: emailEnabled,
        sms_enabled: wasSmsConsented,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      redirect("/app/preferences/notifications?result=consent_error");
    }
  }

  revalidatePath("/app/preferences/notifications");
  redirect("/app/preferences/notifications?result=saved");
}
