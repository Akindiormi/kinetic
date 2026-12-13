"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function createMembershipPlanAction(formData:FormData) {
  const locationId=String(formData.get("location_id")??"");
  const name=String(formData.get("name")??"").trim();
  const description=String(formData.get("description")??"").trim();
  const priceInput=String(formData.get("price")??"").trim();
  const priceMatch=/^(\\d{1,8})(?:\\.(\\d{1,2}))?$/.exec(priceInput);
  const price=priceMatch?Number(priceMatch[1])*100+Number((priceMatch[2]??"").padEnd(2,"0")):NaN;
  const currency=String(formData.get("currency")??"USD").toUpperCase();
  const interval=String(formData.get("billing_interval")??"month");
  if(!locationId||name.length<2||name.length>100||!Number.isSafeInteger(price)||price<0||price>10000000000||! /^[A-Z]{3}$/.test(currency)||!["day","week","month","year","one_time"].includes(interval)) {
    redirect("/app/management/memberships?result=invalid");
  }
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management"])) redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.from("membership_plans").insert({
    location_id:locationId,name,description:description||null,price_cents:price,
    currency,billing_interval:interval,is_active:true,
  });
  if(error) redirect("/app/management/memberships?result=error");
  revalidatePath("/app/management/memberships");
  revalidatePath("/app/membership");
  redirect("/app/management/memberships?result=created");
}

export async function toggleMembershipPlanAction(formData:FormData) {
  const planId=String(formData.get("plan_id")??"");
  const active=String(formData.get("is_active")??"")==="true";
  if(!planId) redirect("/app/management/memberships?result=invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management"])) redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.from("membership_plans").update({is_active:!active,updated_at:new Date().toISOString()}).eq("id",planId);
  if(error) redirect("/app/management/memberships?result=error");
  revalidatePath("/app/management/memberships");
  revalidatePath("/app/membership");
  redirect("/app/management/memberships?result=saved");
}
