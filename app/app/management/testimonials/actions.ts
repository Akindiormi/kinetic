"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles,hasAnyRole } from "@/lib/auth/roles";
async function ownerClient(){const {user,roles}=await getCurrentUserRoles();if(!user)redirect("/login");if(!hasAnyRole(roles,["owner"]))redirect("/app/staff");return {user,supabase:await createClient()};}
export async function saveTestimonialAction(formData:FormData){
 const {user,supabase}=await ownerClient();
 const locationId=String(formData.get("location_id")??"");
 const displayName=String(formData.get("display_name")??"").trim().slice(0,80);
 const quote=String(formData.get("quote")??"").trim().slice(0,600);
 const attribution=String(formData.get("attribution")??"").trim().slice(0,120);
 const sortOrder=Number(formData.get("sort_order")??0);
 const published=formData.get("is_published")==="on";\n const permissionConfirmed=formData.get("permission_confirmed")==="on";
 if(!locationId||displayName.length<1||quote.length<20||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>999||(published&&!permissionConfirmed))redirect("/app/management/testimonials?result=invalid");
 const {error}=await supabase.from("public_testimonials").insert({location_id:locationId,display_name:displayName,quote,attribution:attribution||null,sort_order:sortOrder,is_published:published,publication_permission_confirmed:permissionConfirmed,permission_confirmed_by:permissionConfirmed?user.id:null,permission_confirmed_at:permissionConfirmed?new Date().toISOString():null,created_by:user.id});
 if(error)redirect("/app/management/testimonials?result=error");
 revalidatePath("/app/management/testimonials");revalidatePath("/");
 redirect("/app/management/testimonials?result=saved");
}
export async function updateTestimonialAction(formData:FormData){
 const {supabase}=await ownerClient();const id=String(formData.get("id")??"");const locationId=String(formData.get("location_id")??"");
 const isPublished=formData.get("is_published")==="on";\n const permissionConfirmed=formData.get("permission_confirmed")==="on";
 const sortOrder=Number(formData.get("sort_order")??0);
 if(!id||!locationId||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>999||(isPublished&&!permissionConfirmed))redirect("/app/management/testimonials?result=invalid");
 const {error}=await supabase.from("public_testimonials").update({is_published:isPublished,sort_order:sortOrder,publication_permission_confirmed:permissionConfirmed,permission_confirmed_by:permissionConfirmed? (await getCurrentUserRoles()).user?.id:null,permission_confirmed_at:permissionConfirmed?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",id).eq("location_id",locationId);
 if(error)redirect("/app/management/testimonials?result=error");
 revalidatePath("/app/management/testimonials");revalidatePath("/");
 redirect("/app/management/testimonials?result=updated");
}
export async function deleteTestimonialAction(formData:FormData){
 const {supabase}=await ownerClient();const id=String(formData.get("id")??"");const locationId=String(formData.get("location_id")??"");
 if(!id||!locationId)redirect("/app/management/testimonials?result=invalid");
 const {error}=await supabase.from("public_testimonials").delete().eq("id",id).eq("location_id",locationId);
 if(error)redirect("/app/management/testimonials?result=error");
 revalidatePath("/app/management/testimonials");revalidatePath("/");
 redirect("/app/management/testimonials?result=deleted");
}
