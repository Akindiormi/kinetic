"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function recordCheckInAction(formData: FormData) {
  const locationId=String(formData.get("location_id")??"");
  const email=String(formData.get("member_email")??"").trim();
  const method=String(formData.get("method")??"staff_search");
  if(!locationId||!email||!["staff_search","manual"].includes(method)) redirect("/app/staff/check-ins?result=invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","reception","staff"])) redirect("/app");
  const supabase=await createClient();
  const {error}=await supabase.rpc("record_staff_checkin",{p_location_id:locationId,p_member_email:email,p_method:method});
  if(error){
    const message=error.message.toLowerCase();
    if(message.includes("not enabled")) redirect("/app/staff/check-ins?result=disabled");
    if(message.includes("no member account")) redirect("/app/staff/check-ins?result=not-found");
    redirect("/app/staff/check-ins?result=error");
  }
  revalidatePath("/app/management");
  revalidatePath("/app/staff/check-ins");
  redirect("/app/staff/check-ins?result=checked-in");
}
