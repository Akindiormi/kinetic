"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function toggleTutorialFavoriteAction(formData: FormData) {
  const tutorialId = String(formData.get("tutorial_id") ?? "");
  if (!uuidPattern.test(tutorialId)) redirect("/app/learn");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: existing } = await supabase.from("fitness_tutorial_favorites")
    .select("id").eq("user_id", user.id).eq("tutorial_id", tutorialId).maybeSingle();
  if (existing) {
    await supabase.from("fitness_tutorial_favorites").delete().eq("id", existing.id).eq("user_id", user.id);
  } else {
    await supabase.from("fitness_tutorial_favorites").insert({ user_id: user.id, tutorial_id: tutorialId });
  }
  revalidatePath("/app/learn");
  revalidatePath(`/app/learn/${tutorialId}`);
  redirect(`/app/learn/${tutorialId}`);
}

export async function completeTutorialAction(formData: FormData) {
  const tutorialId = String(formData.get("tutorial_id") ?? "");
  if (!uuidPattern.test(tutorialId)) redirect("/app/learn");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.from("fitness_tutorial_progress").upsert({
    user_id: user.id, tutorial_id: tutorialId, completed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,tutorial_id" });
  revalidatePath("/app/learn");
  revalidatePath(`/app/learn/${tutorialId}`);
  redirect(`/app/learn/${tutorialId}?result=completed`);
}
