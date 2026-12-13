"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function logWorkoutSessionAction(formData: FormData) {
  const assignmentId = String(formData.get("assignment_id") ?? "");
  const durationRaw = String(formData.get("duration_minutes") ?? "").trim();
  const effortRaw = String(formData.get("effort_rating") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const duration = durationRaw ? Number(durationRaw) : null;
  const effort = effortRaw ? Number(effortRaw) : null;

  if (!/^[0-9a-f-]{36}$/i.test(assignmentId)
    || (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 600))
    || (effort !== null && (!Number.isInteger(effort) || effort < 1 || effort > 10))
    || notes.length > 1000) {
    redirect("/app/workouts?result=log-invalid");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: assignment, error: assignmentError } = await supabase
    .from("member_workout_assignments")
    .select("id")
    .eq("id", assignmentId)
    .eq("member_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (assignmentError || !assignment) redirect("/app/workouts?result=log-unavailable");

  const { error } = await supabase.from("member_workout_sessions").insert({
    assignment_id: assignmentId,
    member_id: user.id,
    duration_minutes: duration,
    effort_rating: effort,
    notes: notes || null,
  });

  if (error) redirect("/app/workouts?result=log-error");
  revalidatePath("/app/workouts");
  revalidatePath("/app/trainer/clients");
  redirect("/app/workouts?result=logged");
}
