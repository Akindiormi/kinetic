"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function respondToTrainerQuestionAction(formData:FormData) {
  const questionId=String(formData.get("question_id")??"");
  const response=String(formData.get("response")??"").trim();
  const status=String(formData.get("status")??"in_progress");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(questionId)||response.length>4000||status==="answered"&&!response||!(["in_progress","answered","closed"] as string[]).includes(status)) {
    redirect("/app/staff/questions?result=invalid");
  }
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"])) redirect("/app/staff");
  const supabase=await createClient();
  const updates:{status:string;response:string|null;responded_by:string|null;responded_at:string|null;updated_at:string}={
    status,response:response||null,responded_by:response?user.id:null,responded_at:response?new Date().toISOString():null,updated_at:new Date().toISOString(),
  };
  const {error}=await supabase.from("trainer_questions").update(updates).eq("id",questionId);
  if(error) redirect("/app/staff/questions?result=error");
  revalidatePath("/app/staff/questions");
  revalidatePath("/app/ask-trainer");
  redirect("/app/staff/questions?result=saved");
}
