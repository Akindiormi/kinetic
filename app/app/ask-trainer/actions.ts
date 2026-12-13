"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function submitTrainerQuestionAction(formData:FormData) {
  const locationId=String(formData.get("location_id")??"");
  const subject=String(formData.get("subject")??"").trim();
  const message=String(formData.get("message")??"").trim();
  if(!locationId||subject.length<3||subject.length>140||message.length<5||message.length>4000) {
    redirect("/app/ask-trainer?result=invalid");
  }
  const supabase=await createClient();
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user) redirect("/login");
  const {error:insertError}=await supabase.from("trainer_questions").insert({
    location_id:locationId,member_id:user.id,subject,message,
  });
  if(insertError) redirect("/app/ask-trainer?result=error");
  revalidatePath("/app/ask-trainer");
  redirect("/app/ask-trainer?result=submitted");
}
