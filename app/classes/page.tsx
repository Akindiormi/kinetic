import Link from "next/link";
import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Fitness Classes", description: "Explore strength, mobility, group training and coaching classes at KINETIC gym locations." };

export default async function ClassesPage(){
 const supabase=await createClient();
 const {data:classes}=await supabase.from("classes").select("id,title,description,capacity,locations(name)").eq("is_active",true).order("title");
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="Find your kind of movement" title="CLASSES FOR YOUR LIFE" description="Explore the sessions your gym currently offers. Find a pace that works for you and ask the team about the right starting point."/><section className="mt-10 grid gap-4 md:grid-cols-2">{(classes??[]).map(item=><article key={item.id} className="rounded-[24px] bg-white p-7"><p className="section-label text-[#ee7640]">{Array.isArray(item.locations)?item.locations[0]?.name:"KINETIC"}</p><h2 className="display-font mt-3 text-2xl font-black">{item.title}</h2><p className="mt-3 text-sm leading-6 text-black/55">{item.description??"Ask our team about this class and whether it suits your goals."}</p><p className="mt-4 text-xs text-black/40">{item.capacity?"Capacity: "+item.capacity:"Capacity confirmed by the gym"}</p></article>)}{!classes?.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">Class details are being updated by the gym. Contact the team for current options.</p>}</section><div className="mt-10 rounded-[24px] bg-[#ee7640] p-8 text-white"><h2 className="display-font text-3xl font-black">READY TO MOVE?</h2><p className="mt-3 text-sm">Create an account to explore your member space.</p><Link href="/register" className="mt-5 inline-flex rounded-full bg-white px-5 py-3 text-xs font-extrabold text-black">GET STARTED</Link></div></div><PublicFooter/></main>
}
