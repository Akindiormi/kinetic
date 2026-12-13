import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Our Coaches", description: "Meet KINETIC coaches and explore the training support available at participating gym locations." };

export default async function CoachesPage(){
 const supabase=await createClient();
 const {data:coaches}=await supabase.from("coach_profiles").select("user_id,bio,specialties,qualifications,profiles(full_name)").eq("is_public",true);
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="People who support your progress" title="MEET YOUR COACHES" description="Get to know the coaches whose profiles have been made public by the gym. Ask the team about coaching availability and areas of focus."/><section className="mt-10 grid gap-4 md:grid-cols-2">{(coaches??[]).map(c=>{const p=Array.isArray(c.profiles)?c.profiles[0]:c.profiles;return <article key={c.user_id} className="rounded-[24px] bg-white p-7"><p className="section-label text-[#ee7640]">KINETIC COACH</p><h2 className="display-font mt-3 text-2xl font-black">{p?.full_name??"KINETIC COACH"}</h2><p className="mt-3 text-sm leading-6 text-black/55">{c.bio??"Contact the gym to learn more about this coach."}</p><div className="mt-5 flex flex-wrap gap-2">{[...(Array.isArray(c.specialties)?c.specialties:[]),...(Array.isArray(c.qualifications)?c.qualifications:[])].map((v,i)=><span key={i} className="rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold">{String(v)}</span>)}</div></article>})}{!coaches?.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">Coach profiles will appear here when the gym publishes them.</p>}</section></div><PublicFooter/></main>
}
