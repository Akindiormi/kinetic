"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

const back = (result: string) => redirect(`/app/management/shop?result=${result}`);

export async function createShopProductAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim().slice(0, 1200);
  const category = String(formData.get("category") ?? "").trim().slice(0, 60);
  const priceInput = String(formData.get("price") ?? "").trim();
  const priceMatch = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(priceInput);
  const price = priceMatch ? Number(priceMatch[1]) * 100 + Number((priceMatch[2] ?? "").padEnd(2, "0")) : NaN;
  const currency = String(formData.get("currency") ?? "USD").toUpperCase();
  if (!locationId || name.length < 2 || name.length > 120 || !Number.isSafeInteger(price) || price < 0 || price > 10000000000 || !/^[A-Z]{3}$/.test(currency)) back("invalid");

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");

  const supabase = await createClient();
  const { error } = await supabase.from("shop_products").insert({
    location_id: locationId, name, description: description || null,
    category: category || null, price_cents: price, currency,
    is_published: formData.get("is_published") === "on", created_by: user.id,
  });
  if (error) back("error");
  revalidatePath("/app/management/shop");
  revalidatePath("/shop");
  back("created");
}

export async function updateShopProductAction(formData: FormData) {
  const productId = String(formData.get("product_id") ?? "");
  const locationId = String(formData.get("location_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim().slice(0, 1200);
  const category = String(formData.get("category") ?? "").trim().slice(0, 60);
  const priceInput = String(formData.get("price") ?? "").trim();
  const priceMatch = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(priceInput);
  const price = priceMatch ? Number(priceMatch[1]) * 100 + Number((priceMatch[2] ?? "").padEnd(2, "0")) : NaN;
  const currency = String(formData.get("currency") ?? "USD").toUpperCase();
  if (!productId || !locationId || name.length < 2 || name.length > 120 || !Number.isSafeInteger(price) || price < 0 || price > 10000000000 || !/^[A-Z]{3}$/.test(currency)) back("invalid");

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");

  const supabase = await createClient();
  const { error } = await supabase.from("shop_products").update({
    name, description: description || null, category: category || null,
    price_cents: price, currency, is_published: formData.get("is_published") === "on",
    updated_at: new Date().toISOString(),
  }).eq("id", productId).eq("location_id", locationId);
  if (error) back("error");
  revalidatePath("/app/management/shop");
  revalidatePath("/shop");
  back("saved");
}
