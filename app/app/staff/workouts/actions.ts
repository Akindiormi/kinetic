"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function createWorkoutPlanAction(formData:FormData) {
  const locationId=String(formData.get("location_id")??"");
  const title=String(formData.get("title")??"").trim();
  const description=String(formData.get("description")??"").trim();
  const activityType=String(formData.get("activity_type")??"general").trim();
  const difficulty=String(formData.get("difficulty")??"beginner");
  const duration=Number(formData.get("duration_minutes")??30);
  const awayFriendly=formData.get("away_friendly")==="on";
  const equipment=String(formData.get("equipment_needed")??"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,20);
  const safety=String(formData.get("safety_notes")??"").trim();
  const exerciseLines=String(formData.get("exercises")??"").split("\n").map(x=>x.trim()).filter(Boolean).slice(0,20);
  if(!locationId||title.length<3||title.length>140||!safety||!Number.isInteger(duration)||duration<5||duration>240||!["beginner","intermediate","advanced","all_levels"].includes(difficulty)||!exerciseLines.length) {
    redirect("/app/staff/workouts?result=invalid");
  }
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"])) redirect("/app/staff");
  const supabase=await createClient();
  const {data:plan,error}=await supabase.from("workout_plans").insert({
    location_id:locationId,title,description,activity_type:activityType,difficulty,
    duration_minutes:duration,away_friendly:awayFriendly,equipment_needed:equipment,
    safety_notes:safety,is_published:false,created_by:user.id,
  }).select("id").single();
  if(error||!plan) redirect("/app/staff/workouts?result=error");
  const exerciseRows=exerciseLines.map((line,index)=>{
    const [name,...rest]=line.split("|");
    return {workout_plan_id:plan.id,name:name.trim(),instructions:rest.join("|").trim()||null,sort_order:index};
  });
  const {error:exerciseError}=await supabase.from("workout_exercises").insert(exerciseRows);
  if(exerciseError) redirect("/app/staff/workouts?result=exercise-error");
  const {error:publishError}=await supabase.from("workout_plans").update({
    is_published:true,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString(),
  }).eq("id",plan.id);
  if(publishError) redirect("/app/staff/workouts?result=review-error");
  revalidatePath("/app/workouts");
  revalidatePath("/app/staff/workouts");
  redirect("/app/staff/workouts?result=created");
}


export async function assignWorkoutAction(formData:FormData) {
  const planId=String(formData.get("workout_plan_id")??"");
  const email=String(formData.get("member_email")??"").trim();
  if(!planId||!email) redirect("/app/staff/workouts?result=assign-invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"])) redirect("/app/staff");
  const supabase=await createClient();
  const {error}=await supabase.rpc("assign_workout_to_member",{p_workout_plan_id:planId,p_member_email:email});
  if(error) {
    if(error.message.toLowerCase().includes("member account not found")) redirect("/app/staff/workouts?result=member-not-found");
    redirect("/app/staff/workouts?result=assign-error");
  }
  revalidatePath("/app/workouts");
  redirect("/app/staff/workouts?result=assigned");
}
