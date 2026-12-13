"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
import {getCurrentUserRoles,hasAnyRole} from "@/lib/auth/roles";
async function ownerContext(){const {user,roles}=await getCurrentUserRoles();if(!user)redirect("/login");if(!hasAnyRole(roles,["owner"]))redirect("/app/staff");return {user,supabase:await createClient()};}
export async function assignTeamRoleAction(formData:FormData){
 const {supabase}=await ownerContext();const locationId=String(formData.get("location_id")??"");const email=String(formData.get("email")??"").trim();const role=String(formData.get("role")??"");
 if(!locationId||!email||!["member","trainer","reception","staff","management"].includes(role))redirect("/app/management/team?result=invalid");
 const {data:users,error}=await supabase.rpc("find_location_user_by_email",{p_location_id:locationId,p_email:email});
 if(error||!users?.length)redirect("/app/management/team?result=user-not-found");
 const {error:assignError}=await supabase.rpc("assign_location_role",{target_user_id:users[0].user_id,target_location_id:locationId,new_role:role});
 if(assignError)redirect("/app/management/team?result=assign-error");
 revalidatePath("/app/management/team");revalidatePath("/app");
 redirect("/app/management/team?result=assigned");
}
export async function removeTeamRoleAction(formData:FormData){
 const {supabase}=await ownerContext();const assignmentId=String(formData.get("assignment_id")??"");if(!assignmentId)redirect("/app/management/team?result=invalid");
 const {error}=await supabase.rpc("remove_location_role",{p_assignment_id:assignmentId});
 if(error)redirect("/app/management/team?result=remove-error");
 revalidatePath("/app/management/team");revalidatePath("/app");
 redirect("/app/management/team?result=removed");
}
