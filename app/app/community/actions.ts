"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function memberContext(){const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)redirect("/login");const {data:roles}=await supabase.from("role_assignments").select("location_id").eq("user_id",user.id).eq("role","member").not("location_id","is",null);const locationId=roles?.[0]?.location_id;if(!locationId)redirect("/app");return {supabase,user,locationId};}

export async function createCommunityPostAction(formData:FormData){
 const body=String(formData.get("body")??"").trim();if(!body||body.length>1200)redirect("/app/community?result=invalid");
 const {supabase,user,locationId}=await memberContext();
 const {data:post,error}=await supabase.from("community_posts").insert({location_id:locationId,author_id:user.id,body}).select("id").single();
 if(error||!post)redirect("/app/community?result=error");
 await supabase.from("member_activity_events").insert({member_id:user.id,activity_type:"community_post",source_id:post.id,points:2});
 revalidatePath("/app/community");redirect("/app/community?result=posted");
}

export async function joinChallengeAction(formData:FormData){
 const id=String(formData.get("challenge_id")??"");if(!/^[0-9a-f-]{36}$/i.test(id))redirect("/app/community?result=invalid");
 const {supabase,user}=await memberContext();
 const {error}=await supabase.from("member_challenge_entries").insert({challenge_id:id,member_id:user.id});
 if(error&&!error.message.toLowerCase().includes("duplicate"))redirect("/app/community?result=join-error");
 await supabase.from("member_activity_events").upsert({member_id:user.id,activity_type:"challenge_joined",source_id:id,points:3},{onConflict:"member_id,activity_type,source_id",ignoreDuplicates:true});
 revalidatePath("/app/community");redirect("/app/community?result=joined");
}
