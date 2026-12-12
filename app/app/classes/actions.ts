"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function bookSessionAction(formData: FormData) {
  const sessionId = String(formData.get("session_id") ?? "");
  if (!sessionId) redirect("/app/classes?booking=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("book_class_session", { p_session_id: sessionId });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("not been enabled")) redirect("/app/classes?booking=disabled");
    if (message.includes("full")) redirect("/app/classes?booking=full");
    if (message.includes("already")) redirect("/app/classes?booking=exists");
    redirect("/app/classes?booking=error");
  }
  const result = data as { result?: string } | null;
  revalidatePath("/app/classes");
  redirect(result?.result === "waitlisted" ? "/app/classes?booking=waitlisted" :
    result?.result === "requested" ? "/app/classes?booking=requested" : "/app/classes?booking=confirmed");
}
