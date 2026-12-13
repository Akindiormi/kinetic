"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

export async function createStaffTaskAction(formData: FormData) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app");
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!locationId || !title || title.length > 120 || description.length > 1000) {
    redirect("/app/staff/tasks?result=invalid");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("staff_tasks").insert({
    location_id: locationId,
    title,
    description: description || null,
    created_by: user.id,
    status: "new",
  });
  if (error) redirect("/app/staff/tasks?result=error");
  revalidatePath("/app/staff/tasks");
  redirect("/app/staff/tasks?result=created");
}

export async function updateStaffTaskStatusAction(formData: FormData) {
  const taskId = String(formData.get("task_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!taskId || !["new", "in_progress", "awaiting_someone", "completed"].includes(status)) {
    redirect("/app/staff/tasks?result=invalid");
  }
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management", "reception", "staff"])) redirect("/app");
  const supabase = await createClient();
  const { error } = await supabase.from("staff_tasks").update({
    status,
    updated_at: new Date().toISOString(),
  }).eq("id", taskId);
  if (error) redirect("/app/staff/tasks?result=update-error");
  revalidatePath("/app/staff/tasks");
  redirect("/app/staff/tasks?result=updated");
}

export async function assignStaffTaskAction(formData: FormData) {
  const taskId=String(formData.get("task_id")??"");
  const assignee=String(formData.get("assigned_to")??"").trim();
  const dueValue=String(formData.get("due_at")??"").trim();
  const dueAt=dueValue?new Date(dueValue):null;
  if(!taskId||(dueValue&&(!dueAt||Number.isNaN(dueAt.getTime())))) redirect("/app/staff/tasks?result=invalid");
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management"])) redirect("/app");
  const supabase=await createClient();
  const {error}=await supabase.rpc("assign_staff_task",{
    p_task_id:taskId,p_assignee_id:assignee||null,p_due_at:dueAt?.toISOString()??null,
  });
  if(error) redirect("/app/staff/tasks?result=assign-error");
  revalidatePath("/app/staff/tasks");
  redirect("/app/staff/tasks?result=assigned");
}
