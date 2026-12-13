"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function updateMemberContactAction(formData: FormData) {
  const memberId = String(formData.get("member_id") ?? "");
  const locationId = String(formData.get("location_id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(memberId) || !uuidPattern.test(locationId) || fullName.length < 2 || fullName.length > 120 || phone.length > 40) {
    redirect(`/app/management/members/${memberId}?location=${locationId}&result=invalid`);
  }

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_member_contact_details", {
    p_member_id: memberId,
    p_location_id: locationId,
    p_full_name: fullName,
    p_phone: phone || null,
  });

  if (error) {
    redirect(`/app/management/members/${memberId}?location=${locationId}&result=error`);
  }

  revalidatePath("/app/management/members");
  revalidatePath(`/app/management/members/${memberId}`);
  redirect(`/app/management/members/${memberId}?location=${locationId}&result=saved`);
}
