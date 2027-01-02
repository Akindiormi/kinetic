"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function saveCheckInPolicyAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const enabled = formData.get("enabled") === "on";
  const enabledMethods = ["staff_search", "manual", "qr"].filter((method) => formData.get(method) === "on");
  if (!locationId || (enabled && enabledMethods.length === 0)) {
    redirect("/app/management/check-in?result=invalid");
  }
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner"])) redirect("/app/management");
  const supabase = await createClient();
  const { error } = await supabase.from("policy_settings").upsert({
    location_id: locationId,
    policy_key: "check_in",
    enabled,
    configuration: { enabled_methods: enabledMethods },
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: "location_id,policy_key" });
  if (error) redirect("/app/management/check-in?result=error");
  revalidatePath("/app/management/check-in");
  revalidatePath("/app/staff/check-ins");
  redirect("/app/management/check-in?result=saved");
}
