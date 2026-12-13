"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function createNutritionPlanAction(formData: FormData) {
  const locationId=String(formData.get("location_id")??"");
  const title=String(formData.get("title")??"").trim();
  const description=String(formData.get("description")??"").trim();
  const guidance=String(formData.get("guidance")??"").trim();
  const meals=String(formData.get("meals")??"").split("\n").map(x=>x.trim()).filter(Boolean).slice(0,12).map(line=>{const [name,...rest]=line.split("|");return {name:name.trim(),details:rest.join("|").trim()};});
  const number=(key:string)=>{const raw=String(formData.get(key)??"").trim();return raw?Number(raw):null;};
  const calories=number("daily_calorie_target"),protein=number("protein_target_g"),carbs=number("carbs_target_g"),fat=number("fat_target_g");
  if(!locationId||title.length<3||!guidance||!meals.length||[calories,protein,carbs,fat].some(x=>x!==null&&!Number.isInteger(x))) redirect("/app/staff/nutrition?result=invalid");
  const {user,roles}=await getCurrentUserRoles();if(!user)redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"]))redirect("/app/staff");
  const supabase=await createClient();
  const {data:plan,error}=await supabase.from("nutrition_plans").insert({location_id:locationId,title,description,guidance,meals,daily_calorie_target:calories,protein_target_g:protein,carbs_target_g:carbs,fat_target_g:fat,is_published:false,created_by:user.id}).select("id").single();
  if(error||!plan)redirect("/app/staff/nutrition?result=error");
  const {error:publishError}=await supabase.from("nutrition_plans").update({is_published:true,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",plan.id);
  if(publishError)redirect("/app/staff/nutrition?result=review-error");
  revalidatePath("/app/nutrition");revalidatePath("/app/staff/nutrition");
  redirect("/app/staff/nutrition?result=created");
}

export async function assignNutritionPlanAction(formData:FormData) {
  const planId=String(formData.get("nutrition_plan_id")??"");
  const email=String(formData.get("member_email")??"").trim();
  const notes=String(formData.get("coach_notes")??"").trim();
  if(!planId||!email)redirect("/app/staff/nutrition?result=assign-invalid");
  const {user,roles}=await getCurrentUserRoles();if(!user)redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"]))redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.rpc("assign_nutrition_plan_to_member",{p_nutrition_plan_id:planId,p_member_email:email,p_coach_notes:notes||null});
  if(error)redirect(error.message.toLowerCase().includes("member account not found")?"/app/staff/nutrition?result=member-not-found":"/app/staff/nutrition?result=assign-error");
  revalidatePath("/app/nutrition");redirect("/app/staff/nutrition?result=assigned");
}
