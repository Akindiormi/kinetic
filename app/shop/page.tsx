import Link from "next/link";
import { PublicHeader, PublicFooter, PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pro Shop", description: "Explore products listed by participating KINETIC gym locations in the KINETIC Pro Shop." };

export default async function ProShopPage({ searchParams }: { searchParams: Promise<{ location?: string; category?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data: products }, { data: locations }] = await Promise.all([
    supabase.from("shop_products")
      .select("id,location_id,name,description,category,price_cents,currency,locations(name)")
      .eq("is_published", true).order("created_at", { ascending: false }),
    supabase.from("locations").select("id,name").eq("is_active", true).order("name"),
  ]);
  const selectedLocation = locations?.some((location) => location.id === params.location) ? params.location : "";
  const categories = [...new Set((products ?? []).map((product) => product.category).filter((category): category is string => Boolean(category)))].sort();
  const selectedCategory = categories.includes(params.category ?? "") ? params.category : "";
  const visibleProducts = (products ?? []).filter((product) =>
    (!selectedLocation || product.location_id === selectedLocation) &&
    (!selectedCategory || product.category === selectedCategory)
  );
  const money = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  return <main><PublicHeader/><div className="container-wide py-10">
    <PageHero eyebrow="The KINETIC Pro Shop" title="GEAR UP. SHOW UP" description="Explore products listed by participating KINETIC gym locations. Contact your gym to confirm product details and availability."/>
    <form method="get" className="mt-8 flex flex-wrap items-end gap-3 rounded-[22px] bg-white p-5">
      <label className="grid gap-2 text-xs font-bold">GYM LOCATION<select name="location" defaultValue={selectedLocation} className="min-w-48 rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All locations</option>{(locations ?? []).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
      <label className="grid gap-2 text-xs font-bold">CATEGORY<select name="category" defaultValue={selectedCategory ?? ""} className="min-w-44 rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
      <button className="orange-button pill px-5 py-3 text-xs font-extrabold">FILTER PRODUCTS</button>
      {(selectedLocation || selectedCategory) && <Link href="/shop" className="px-3 py-3 text-xs font-bold text-black/50">CLEAR FILTERS</Link>}
    </form>
    <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visibleProducts.map((product) => <article key={product.id} className="flex flex-col rounded-[24px] bg-white p-7">
        <p className="section-label text-[#ee7640]">{product.category || "PRO SHOP"} · {Array.isArray(product.locations) ? product.locations[0]?.name : "KINETIC"}</p>
        <h2 className="display-font mt-4 text-2xl font-black tracking-[-.05em]">{product.name}</h2>
        <p className="mt-3 flex-1 text-sm leading-6 text-black/55">{product.description || "Contact the gym for product details."}</p>
        <p className="mt-6 text-2xl font-black">{money(product.price_cents, product.currency)}</p>
        <Link href={`/contact?location=${product.location_id}&product=${encodeURIComponent(product.name)}`} className="orange-button pill mt-5 inline-flex justify-center px-5 py-3 text-xs font-extrabold">ENQUIRE ABOUT PRODUCT</Link>
      </article>)}
      {!visibleProducts.length && <div className="rounded-[24px] bg-white p-7 sm:col-span-2 lg:col-span-3"><h2 className="display-font text-xl font-black">{products?.length ? "NO MATCHING PRODUCTS." : "THE SHOP IS GETTING READY."}</h2><p className="mt-3 text-sm text-black/55">{products?.length ? "Try another location or category filter." : "Products will appear here when a gym publishes its catalogue."}</p></div>}
    </section>
    <p className="mt-6 text-xs leading-5 text-black/40">Prices are informational. Online ordering, inventory availability, reservations, pickup, delivery and payments are not available in this release. Confirm availability and purchase terms directly with the gym.</p>
  </div><PublicFooter/></main>;
}
