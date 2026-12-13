"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function updateMembershipRequestAction(formData:FormData) {
  const id=String(formData.get("request_id")??"");
  const status=String(formData.get("status")??"");
  const staffNote=String(formData.get("staff_note")??"").trim().slice(0,1000);
  if(!id||!["reviewing","contacted","declined"].includes(status)) redirect("/app/management/memberships/requests?result=invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","reception","staff"])) redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.from("membership_requests").update({
    status,staff_note:staffNote||null,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString(),
  }).eq("id",id);
  if(error) redirect("/app/management/memberships/requests?result=error");
  revalidatePath("/app/management/memberships/requests");
  redirect("/app/management/memberships/requests?result=saved");
}
