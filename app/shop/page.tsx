import Link from "next/link";
import { PublicHeader, PublicFooter, PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pro Shop", description: "Explore products listed by participating KINETIC gym locations in the KINETIC Pro Shop." };

export default async function ProShopPage() {
  const supabase = await createClient();
  const { data: products } = await supabase.from("shop_products")
    .select("id,location_id,name,description,category,price_cents,currency,locations(name)")
    .eq("is_published", true).order("created_at", { ascending: false });
  const money = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  return <main><PublicHeader/><div className="container-wide py-10">
    <PageHero eyebrow="The KINETIC Pro Shop" title="GEAR UP. SHOW UP" description="Explore products listed by participating KINETIC gym locations. Contact your gym to confirm product details and availability."/>
    <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(products ?? []).map((product) => <article key={product.id} className="flex flex-col rounded-[24px] bg-white p-7">
        <p className="section-label text-[#ee7640]">{product.category || "PRO SHOP"} · {Array.isArray(product.locations) ? product.locations[0]?.name : "KINETIC"}</p>
        <h2 className="display-font mt-4 text-2xl font-black tracking-[-.05em]">{product.name}</h2>
        <p className="mt-3 flex-1 text-sm leading-6 text-black/55">{product.description || "Contact the gym for product details."}</p>
        <p className="mt-6 text-2xl font-black">{money(product.price_cents, product.currency)}</p>
        <Link href="/contact" className="orange-button pill mt-5 inline-flex justify-center px-5 py-3 text-xs font-extrabold">CONTACT GYM</Link>
      </article>)}
      {!products?.length && <div className="rounded-[24px] bg-white p-7 sm:col-span-2 lg:col-span-3"><h2 className="display-font text-xl font-black">THE SHOP IS GETTING READY.</h2><p className="mt-3 text-sm text-black/55">Products will appear here when a gym publishes its catalogue.</p></div>}
    </section>
    <p className="mt-6 text-xs leading-5 text-black/40">Prices are informational. Online ordering, inventory availability, reservations, pickup, delivery and payments are not available in this release. Confirm availability and purchase terms directly with the gym.</p>
  </div><PublicFooter/></main>;
}
