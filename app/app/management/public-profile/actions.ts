"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles,hasAnyRole } from "@/lib/auth/roles";
export async function savePublicProfileAction(formData:FormData){
 const locationId=String(formData.get("location_id")??"");
 const businessName=String(formData.get("business_name")??"").trim().slice(0,120);
 const tagline=String(formData.get("tagline")??"").trim().slice(0,160);
 const description=String(formData.get("description")??"").trim().slice(0,1200);
 const email=String(formData.get("email")??"").trim().slice(0,254);
 const phone=String(formData.get("phone")??"").trim().slice(0,40);
 const address=String(formData.get("address")??"").trim().slice(0,300);
 const website=String(formData.get("website")??"").trim().slice(0,300);
 const published=formData.get("published")==="on";
 if(!locationId||businessName.length<2|| (email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || (website&&!/^https:\/\//i.test(website))) redirect("/app/management/public-profile?result=invalid");
 const {user,roles}=await getCurrentUserRoles();
 if(!user) redirect("/login");
 if(!hasAnyRole(roles,["owner"])) redirect("/app/staff");
 const supabase=await createClient();
 const {error}=await supabase.from("gym_settings").upsert({location_id:locationId,setting_key:"public_profile",setting_value:{business_name:businessName,tagline,description,email,phone,address,website,published},updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:"location_id,setting_key"});
 if(error) redirect("/app/management/public-profile?result=error");
 revalidatePath("/app/management/public-profile");revalidatePath("/contact");revalidatePath("/about");revalidatePath("/");
 redirect("/app/management/public-profile?result=saved");
}
