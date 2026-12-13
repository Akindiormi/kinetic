"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function splitList(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 20);
}

export async function saveMemberProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const returnTo = String(formData.get("return_to") ?? "") === "/app/onboarding" ? "/app/onboarding" : "/app";
  const fullName = String(formData.get("full_name") ?? "").trim().replace(/\\s+/g, " ").slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 30);
  const experience = String(formData.get("experience_level") ?? "");
  const allowedExperience = ["beginner", "intermediate", "advanced"];
  if (fullName.length < 2 || (experience && !allowedExperience.includes(experience)) || (phone && !/^[+0-9() .-]{7,30}$/.test(phone))) {
    redirect(`${returnTo}?profile=invalid`);
  }

  const goals = splitList(formData.get("goals"));
  const activities = splitList(formData.get("preferred_activities"));
  const equipment = splitList(formData.get("equipment_preferences"));
  const availableDays = splitList(formData.get("available_days"));
  const availableTime = String(formData.get("available_time") ?? "").trim().slice(0, 80);

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone: phone || null })
    .eq("id", user.id);
  if (profileError) redirect(`${returnTo}?profile=error`);

  const { error: preferencesError } = await supabase
    .from("member_preferences")
    .upsert({
      user_id: user.id,
      goals,
      preferred_activities: activities,
      equipment_preferences: equipment,
      experience_level: experience || null,
      available_time: { days: availableDays, preferred_time: availableTime },
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

  if (preferencesError) redirect(`${returnTo}?profile=error`);
  revalidatePath("/app");
  revalidatePath("/app/onboarding");
  redirect("/app?profile=saved");
}
