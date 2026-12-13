"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

async function requireManager() {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app");
  return createClient();
}

export async function createClassAction(formData: FormData) {
  const supabase = await requireManager();
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawCapacity = String(formData.get("capacity") ?? "").trim();
  const capacity = rawCapacity ? Number(rawCapacity) : null;
  if (!locationId || !title || (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 500))) {
    redirect("/app/management/classes?result=invalid");
  }
  const { error } = await supabase.from("classes").insert({
    location_id: locationId, title, description: description || null, capacity,
  });
  if (error) redirect("/app/management/classes?result=error");
  revalidatePath("/app/management/classes");
  redirect("/app/management/classes?result=class-created");
}

export async function createSessionAction(formData: FormData) {
  const supabase = await requireManager();
  const classId = String(formData.get("class_id") ?? "");
  const startsAt = new Date(String(formData.get("starts_at") ?? ""));
  const endsAt = new Date(String(formData.get("ends_at") ?? ""));
  const rawCapacity = String(formData.get("capacity_override") ?? "").trim();
  const capacity = rawCapacity ? Number(rawCapacity) : null;
  if (!classId || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) ||
      endsAt <= startsAt || startsAt <= new Date() ||
      (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 500))) {
    redirect("/app/management/classes?result=invalid");
  }
  const { error } = await supabase.from("class_sessions").insert({
    class_id: classId,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    capacity_override: capacity,
  });
  if (error) redirect("/app/management/classes?result=session-error");
  revalidatePath("/app/management/classes");
  revalidatePath("/app/classes");
  redirect("/app/management/classes?result=session-created");
}


export async function assignSessionCoachAction(formData: FormData) {
  const sessionId = String(formData.get("session_id") ?? "");
  const coachId = String(formData.get("coach_id") ?? "").trim();
  if (!sessionId) redirect("/app/management/classes?result=coach-error");
  const supabase = await requireManager();
  const { error } = await supabase.rpc("assign_session_coach", {
    p_session_id: sessionId,
    p_coach_id: coachId || null,
  });
  if (error) redirect("/app/management/classes?result=coach-error");
  revalidatePath("/app/management/classes");
  revalidatePath("/app/staff");
  redirect("/app/management/classes?result=coach-assigned");
}

export async function updateClassDetailsAction(formData: FormData) {
  const supabase = await requireManager();
  const classId = String(formData.get("class_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawCapacity = String(formData.get("capacity") ?? "").trim();
  const capacity = rawCapacity ? Number(rawCapacity) : null;
  const isActive = formData.get("is_active") === "on";
  if (!classId || !title || (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 500))) {
    redirect("/app/management/classes?result=invalid");
  }
  const { error } = await supabase.from("classes").update({
    title, description: description || null, capacity, is_active: isActive, updated_at: new Date().toISOString(),
  }).eq("id", classId);
  if (error) redirect("/app/management/classes?result=error");
  revalidatePath("/app/management/classes");
  revalidatePath("/classes");
  revalidatePath("/schedule");
  redirect("/app/management/classes?result=class-updated");
}
