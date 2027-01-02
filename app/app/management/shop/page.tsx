import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShoppingBag, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { createShopProductAction, updateShopProductAction } from "./actions";

export default async function ShopManagementPage({ searchParams }: { searchParams: Promise<{ location?: string; result?: string }> }) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");
  const supabase = await createClient();
  const params = await searchParams;
  const [{ data: locations }, { data: products }] = await Promise.all([
    supabase.from("locations").select("id,name").eq("is_active", true).order("name"),
    supabase.from("shop_products").select("id,location_id,name,description,category,price_cents,currency,is_published,locations(name)").order("created_at", { ascending: false }),
  ]);
  const selected = locations?.find((location) => location.id === params.location) ?? locations?.[0];
  const visibleProducts = (products ?? []).filter((product) => !params.location || product.location_id === selected?.id);
  const notices: Record<string,string> = {
    created: "Product added to the catalogue.",
    saved: "Product details and publication status saved.",
    invalid: "Check the product name, price, currency and location.",
    error: "The product could not be saved. Check migration 017 and location permissions.",
  };
  const money = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MANAGEMENT</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/management" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MANAGEMENT HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><ShoppingBag className="text-[#ee7640]"/><p className="section-label mt-4 text-[#ee7640]">PRO SHOP</p><h1 className="display-font mt-2 text-4xl font-black tracking-[-.08em] md:text-6xl">YOUR GEAR.<br/>YOUR CATALOGUE<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-2xl text-sm leading-7 text-white/55">Add products and choose what visitors can see at each location. This first release manages catalogue information only; it does not track stock, accept orders or process payments.</p></section>
      {params.result && notices[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
      {!locations?.length ? <p className="mt-6 rounded-2xl bg-white p-6 text-sm">Create an active gym location before adding shop products.</p> : <>
        <form method="get" className="mt-6 flex flex-wrap items-center gap-3"><label className="text-xs font-bold">LOCATION<select name="location" defaultValue={selected?.id} className="ml-3 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm">{locations.map((location)=><option key={location.id} value={location.id}>{location.name}</option>)}</select></label><button className="rounded-full bg-[#161616] px-4 py-3 text-xs font-bold text-white">LOAD LOCATION</button></form>
        <div className="mt-6 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><p className="section-label text-[#ee7640]">NEW PRODUCT</p><h2 className="display-font mt-1 text-2xl font-black">ADD TO PRO SHOP</h2>
            <form action={createShopProductAction} className="mt-5 grid gap-4"><input type="hidden" name="location_id" value={selected?.id}/>
              <label className="text-xs font-bold">PRODUCT NAME<input name="name" required minLength={2} maxLength={120} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
              <label className="text-xs font-bold">CATEGORY (OPTIONAL)<input name="category" maxLength={60} placeholder="Apparel, equipment, accessories" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
              <label className="text-xs font-bold">DESCRIPTION<textarea name="description" rows={3} maxLength={1200} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
              <div className="grid grid-cols-2 gap-3"><label className="text-xs font-bold">PRICE<input name="price" type="number" min="0" max="100000000" step="0.01" required placeholder="29.99" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm"/></label><label className="text-xs font-bold">CURRENCY<input name="currency" defaultValue="USD" minLength={3} maxLength={3} required className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm"/></label></div>
              <label className="flex items-center gap-3 text-xs font-bold"><input type="checkbox" name="is_published" className="size-4"/> PUBLISH ON PUBLIC SHOP</label>
              <p className="text-xs leading-5 text-black/45">Price is informational catalogue data. It does not reserve stock or charge a customer.</p>
              <button disabled={!selected} className="orange-button pill flex items-center justify-center gap-2 px-5 py-4 text-xs font-extrabold disabled:opacity-40"><Plus size={15}/> ADD PRODUCT</button>
            </form>
          </section>
          <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><p className="section-label text-[#ee7640]">LOCATION CATALOGUE</p><h2 className="display-font mt-1 text-2xl font-black">MANAGE PRODUCTS</h2>
            <div className="mt-5 space-y-4">{visibleProducts.map((product)=><article key={product.id} className="rounded-2xl bg-[#f7f6f3] p-5"><form action={updateShopProductAction} className="grid gap-3"><input type="hidden" name="product_id" value={product.id}/><input type="hidden" name="location_id" value={product.location_id}/>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold text-black/45">{Array.isArray(product.locations)?product.locations[0]?.name:"Gym location"}</p><span className="text-[10px] font-bold text-black/45">{product.is_published?"PUBLISHED":"DRAFT"}</span></div>
              <label className="text-xs font-bold">PRODUCT NAME<input name="name" required maxLength={120} defaultValue={product.name} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm"/></label>
              <label className="text-xs font-bold">CATEGORY<input name="category" maxLength={60} defaultValue={product.category??""} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm"/></label>
              <label className="text-xs font-bold">DESCRIPTION<textarea name="description" rows={2} maxLength={1200} defaultValue={product.description??""} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm"/></label>
              <div className="grid grid-cols-2 gap-3"><label className="text-xs font-bold">PRICE<input name="price" type="number" min="0" max="100000000" step="0.01" required defaultValue={(product.price_cents/100).toFixed(2)} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm"/></label><label className="text-xs font-bold">CURRENCY<input name="currency" minLength={3} maxLength={3} required defaultValue={product.currency} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm"/></label></div>
              <label className="flex items-center gap-3 text-xs font-bold"><input type="checkbox" name="is_published" defaultChecked={product.is_published} className="size-4"/> VISIBLE ON PUBLIC SHOP</label>
              <button className="rounded-full bg-[#161616] px-4 py-3 text-xs font-bold text-white">SAVE PRODUCT</button>
            </form></article>)}{!visibleProducts.length&&<p className="rounded-xl bg-[#f7f6f3] p-5 text-sm text-black/45">No products for this location yet.</p>}</div>
          </section>
        </div>
      </>}
    </div>
  </main>;
}
