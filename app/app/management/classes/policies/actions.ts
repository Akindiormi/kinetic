"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function saveClassBookingPolicyAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const enabled = formData.get("enabled") === "on";
  const waitlistEnabled = formData.get("waitlist_enabled") === "on";
  const requireApproval = formData.get("require_approval") === "on";
  const rawCutoff = String(formData.get("cancellation_cutoff_hours") ?? "0");
  const cutoff = Number(rawCutoff);

  if (!locationId || !Number.isInteger(cutoff) || cutoff < 0 || cutoff > 720) {
    redirect("/app/management/classes/policies?result=invalid");
  }

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner"])) redirect("/app/management");

  const supabase = await createClient();
  const { error } = await supabase.from("policy_settings").upsert({
    location_id: locationId,
    policy_key: "class_booking",
    enabled,
    configuration: {
      waitlist_enabled: waitlistEnabled,
      require_approval: requireApproval,
      cancellation_cutoff_hours: cutoff,
    },
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: "location_id,policy_key" });

  if (error) redirect("/app/management/classes/policies?result=error");
  revalidatePath("/app/management/classes/policies");
  revalidatePath("/app/classes");
  redirect("/app/management/classes/policies?result=saved");
}
