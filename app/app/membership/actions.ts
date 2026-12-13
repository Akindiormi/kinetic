"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function requestMembershipAction(formData:FormData) {
  const planId=String(formData.get("plan_id")??"");
  const locationId=String(formData.get("location_id")??"");
  const message=String(formData.get("member_message")??"").trim().slice(0,1000);
  if(!planId||!locationId) redirect("/app/membership?result=invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {error}=await supabase.from("membership_requests").insert({
    user_id:user.id,plan_id:planId,location_id:locationId,member_message:message||null,
  });
  if(error) redirect("/app/membership?result=error");
  revalidatePath("/app/membership");
  revalidatePath("/app/management/memberships/requests");
  redirect("/app/membership?result=requested");
}
