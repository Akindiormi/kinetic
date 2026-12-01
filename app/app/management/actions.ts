"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createLocationAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "America/New_York").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  if (!name) redirect("/app/management?setup=missing-name");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_owner_location", {
    p_name: name,
    p_timezone: timezone,
    p_phone: phone || null,
  });

  if (error) redirect("/app/management?setup=error");
  revalidatePath("/app/management");
  redirect("/app/management?setup=created");
}
