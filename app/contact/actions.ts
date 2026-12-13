"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function submitPublicLeadAction(formData: FormData) {
  if (String(formData.get("website_url") ?? "").trim()) redirect("/contact?result=submitted");
  const locationId=String(formData.get("location_id")??"");
  const requestType=String(formData.get("request_type")??"");
  const fullName=String(formData.get("full_name")??"").trim().slice(0,120);
  const email=String(formData.get("email")??"").trim().slice(0,254).toLowerCase();
  const phone=String(formData.get("phone")??"").trim().slice(0,40);
  const message=String(formData.get("message")??"").trim().slice(0,1200);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(locationId)
    || !["free_trial","general_enquiry","product_enquiry"].includes(requestType)
    || fullName.length<2
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || (phone&&!/^[+()\d\s.-]{7,40}$/.test(phone))) redirect("/contact?result=invalid");
  const supabase=await createClient();
  const {error}=await supabase.from("public_leads").insert({location_id:locationId,request_type:requestType,full_name:fullName,email,phone:phone||null,message:message||null});
  if(error) redirect("/contact?result=error");
  revalidatePath("/app/staff/leads");
  redirect("/contact?result=submitted");
}

export async function updatePublicLeadAction(formData: FormData) {
  const leadId=String(formData.get("lead_id")??"");
  const status=String(formData.get("status")??"");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId)
    || !["new","reviewing","contacted","closed"].includes(status)) redirect("/app/staff/leads?result=invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","reception","staff"])) redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.rpc("update_public_lead_status",{p_lead_id:leadId,p_status:status});
  if(error) redirect("/app/staff/leads?result=error");
  revalidatePath("/app/staff/leads");
  redirect("/app/staff/leads?result=saved");
}
