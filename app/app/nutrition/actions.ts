"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function logFoodAction(formData:FormData) {
 const food=String(formData.get("food_name")??"").trim();
 const meal=String(formData.get("meal_type")??"");
 const calories=Number(formData.get("calories")??0);
 const protein=Number(formData.get("protein_g")??0),carbs=Number(formData.get("carbs_g")??0),fat=Number(formData.get("fat_g")??0);
 const serving=String(formData.get("serving_description")??"").trim();
 if(food.length<2||food.length>160||!["breakfast","lunch","dinner","snack"].includes(meal)||![calories,protein,carbs,fat].every(Number.isFinite)||!Number.isInteger(calories)||calories<0||calories>10000||protein<0||protein>1000||carbs<0||carbs>1500||fat<0||fat>500)redirect("/app/nutrition?result=invalid");
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect("/login");
 const {error}=await supabase.from("member_food_logs").insert({member_id:user.id,meal_type:meal,food_name:food,serving_description:serving||null,calories,protein_g:protein,carbs_g:carbs,fat_g:fat});
 if(error)redirect("/app/nutrition?result=error");
 revalidatePath("/app/nutrition");revalidatePath("/app/community");redirect("/app/nutrition?result=logged");
}
