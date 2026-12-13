import Link from "next/link";
import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Membership Options", description: "Explore membership plans and pricing published by participating KINETIC gym locations." };

export default async function PricingPage(){
 const supabase=await createClient();
 const {data:plans}=await supabase.from("membership_plans").select("id,name,description,price_cents,currency,billing_interval,locations(name)").eq("is_active",true).order("price_cents");
 const money=(c:number,currency:string)=>new Intl.NumberFormat("en-US",{style:"currency",currency}).format(c/100);
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="Membership at KINETIC" title="FIND YOUR FIT" description="Explore membership options currently published by participating gym locations. Your gym team can explain what's included and confirm availability."/><section className="mt-10 grid gap-4 md:grid-cols-2">{(plans??[]).map(p=><article key={p.id} className="rounded-[24px] bg-white p-7"><p className="section-label text-[#ee7640]">{Array.isArray(p.locations)?p.locations[0]?.name:"KINETIC"} · {p.billing_interval.replace("_"," ")}</p><h2 className="display-font mt-3 text-2xl font-black">{p.name}</h2><p className="mt-3 text-sm leading-6 text-black/55">{p.description??"Contact the gym for membership details."}</p><p className="mt-6 text-3xl font-black">{money(p.price_cents,p.currency)}</p><Link href="/register" className="orange-button pill mt-5 inline-flex px-5 py-3 text-xs font-extrabold">JOIN KINETIC</Link></article>)}{!plans?.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">Membership details and pricing will be confirmed by your gym.</p>}</section><p className="mt-6 text-xs text-black/40">Displayed prices are informational. Membership activation and payment terms are confirmed directly with the gym.</p></div><PublicFooter/></main>
}
