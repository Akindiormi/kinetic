"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

const providers = ["youtube", "vimeo", "mux", "cloudflare_stream"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validVideoId(provider: string, id: string) {
  if (provider === "youtube") return /^[A-Za-z0-9_-]{11}$/.test(id);
  if (provider === "vimeo") return /^\d{6,12}$/.test(id);
  if (provider === "mux") return /^[A-Za-z0-9_-]{10,80}$/.test(id);
  if (provider === "cloudflare_stream") return /^[a-f0-9]{32}$/i.test(id);
  return false;
}

export async function createFitnessTutorialAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "general");
  const description = String(formData.get("description") ?? "").trim();
  const difficulty = String(formData.get("difficulty") ?? "beginner");
  const provider = String(formData.get("video_provider") ?? "youtube");
  const videoId = String(formData.get("provider_video_id") ?? "").trim();
  const duration = Number(formData.get("duration_seconds") ?? 60);
  const instructions = String(formData.get("instructions") ?? "").trim();
  const mistakes = String(formData.get("common_mistakes") ?? "").trim();
  const safety = String(formData.get("safety_notes") ?? "").trim();
  const equipment = String(formData.get("equipment_needed") ?? "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  const muscles = String(formData.get("target_muscles") ?? "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const rightsConfirmed = formData.get("rights_confirmed") === "on";
  const aiGenerated = formData.get("is_ai_generated") === "on";

  if (!uuidPattern.test(locationId) || title.length < 3 || title.length > 140 ||
    !["beginner","strength","muscle_building","weight_loss","cardio","mobility","flexibility","nutrition","general"].includes(category) ||
    description.length < 10 || description.length > 2000 ||
    !["beginner","intermediate","advanced","all_levels"].includes(difficulty) ||
    !providers.includes(provider as typeof providers[number]) || !validVideoId(provider, videoId) ||
    !Number.isInteger(duration) || duration < 15 || duration > 7200 ||
    instructions.length < 10 || instructions.length > 5000 || safety.length < 5 || safety.length > 2000 ||
    (sourceUrl && (!sourceUrl.startsWith("https://") || sourceUrl.length > 1000))) {
    redirect("/app/management/learning?result=invalid");
  }

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management","trainer"])) redirect("/app/staff");

  const supabase = await createClient();
  const { error } = await supabase.from("fitness_tutorials").insert({
    location_id: locationId, title, category, description, difficulty,
    duration_seconds: duration, video_provider: provider, provider_video_id: videoId,
    instructions, common_mistakes: mistakes || null, safety_notes: safety,
    equipment_needed: equipment, target_muscles: muscles, source_url: sourceUrl || null,
    rights_confirmed: rightsConfirmed, is_ai_generated: aiGenerated,
    status: "draft", created_by: user.id,
  });
  if (error) redirect("/app/management/learning?result=save-error");
  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=draft-created");
}

export async function publishFitnessTutorialAction(formData: FormData) {
  const tutorialId = String(formData.get("tutorial_id") ?? "");
  if (!uuidPattern.test(tutorialId)) redirect("/app/management/learning?result=invalid");
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_tutorials").update({
    status: "published", reviewed_by: user.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq("id", tutorialId).eq("status", "draft").eq("rights_confirmed", true);
  if (error) redirect("/app/management/learning?result=publish-error");
  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=published");
}

export async function requestAiFitnessVideoAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const topic = String(formData.get("exercise_or_topic") ?? "").trim();
  const style = String(formData.get("visual_style") ?? "realistic_coach");
  const duration = Number(formData.get("target_duration_seconds") ?? 60);
  const brief = String(formData.get("creative_brief") ?? "").trim();
  if (!uuidPattern.test(locationId) || title.length < 3 || title.length > 140 ||
    topic.length < 3 || topic.length > 160 ||
    !["realistic_coach","anatomy_explainer","motion_graphics"].includes(style) ||
    !Number.isInteger(duration) || duration < 15 || duration > 180 ||
    brief.length < 20 || brief.length > 4000) redirect("/app/management/learning?result=request-invalid");

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management","trainer"])) redirect("/app/staff");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_video_generation_requests").insert({
    location_id: locationId, title, exercise_or_topic: topic, visual_style: style,
    target_duration_seconds: duration, creative_brief: brief, requested_by: user.id, status: "queued",
  });
  if (error) redirect("/app/management/learning?result=request-error");
  revalidatePath("/app/management/learning");
  redirect("/app/management/learning?result=requested");
}
