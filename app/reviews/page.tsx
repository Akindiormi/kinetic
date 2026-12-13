import Link from "next/link";
import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";

type ReviewParams={location?:string};
export const metadata = { title: "Member Reviews", description: "Read testimonials that KINETIC members have approved for public sharing." };

export default async function ReviewsPage({searchParams}:{searchParams:Promise<ReviewParams>}) {
 const supabase=await createClient();
 const params=await searchParams;
 const {data:locations}=await supabase.from("locations").select("id,name").eq("is_active",true).order("name");
 const locationId=(locations??[]).some(x=>x.id===params.location)?params.location:"";
 let query=supabase.from("public_testimonials").select("id,location_id,display_name,quote,attribution,locations(name)").eq("is_published",true).order("sort_order").order("created_at",{ascending:false}).limit(100);
 if(locationId)query=query.eq("location_id",locationId);
 const {data:reviews}=await query;
 const rows=reviews??[];
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="Community voices" title="REAL PEOPLE. REAL PROGRESS." description="Read experiences shared by people in our gym community. Every story shown here has been selected for public display by the gym."/>
 <form method="get" className="mt-8 flex flex-col gap-3 rounded-[22px] bg-white p-5 sm:flex-row sm:items-end"><label className="flex-1 text-xs font-bold">GYM LOCATION<select name="location" defaultValue={locationId} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All locations</option>{(locations??[]).map(location=><option key={location.id} value={location.id}>{location.name}</option>)}</select></label><button className="rounded-full bg-[#161616] px-6 py-3.5 text-xs font-black text-white">FILTER STORIES</button>{locationId&&<Link href="/reviews" className="px-3 py-3 text-xs font-bold text-black/55">CLEAR</Link>}</form>
 <section className="mt-8"><p className="section-label text-[#ee7640]">{rows.length} PUBLISHED {rows.length===1?"STORY":"STORIES"}</p>{rows.length?<div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{rows.map(review=>{const location=Array.isArray(review.locations)?review.locations[0]:review.locations;return <article key={review.id} className="flex min-h-[250px] flex-col rounded-[24px] bg-white p-7"><p className="display-font text-4xl text-[#ee7640]">“</p><blockquote className="flex-1 text-sm leading-7 text-black/70">{review.quote}</blockquote><div className="mt-7 border-t border-black/10 pt-4"><p className="text-xs font-extrabold">{review.display_name}</p>{review.attribution&&<p className="mt-1 text-xs text-black/45">{review.attribution}</p>}<p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-[#ee7640]">{location?.name??"KINETIC"}</p></div></article>})}</div>:<div className="mt-4 rounded-[24px] bg-white p-8"><h2 className="display-font text-2xl font-black">MORE STORIES ARE ON THE WAY.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-black/55">There are no published testimonials for this selection yet. We only share stories the gym has permission to publish.</p><Link href="/contact" className="orange-button pill mt-6 inline-flex px-5 py-3 text-xs font-extrabold">CONTACT THE GYM</Link></div>}</section>
 </div><PublicFooter/></main>;
}
