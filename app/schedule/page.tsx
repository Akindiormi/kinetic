import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";

type ScheduleParams = { location?: string; class?: string };

export const metadata = { title: "Class Schedule", description: "Browse upcoming KINETIC gym classes and sessions by location and class type." };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<ScheduleParams> }) {
 const supabase=await createClient();
 const params=await searchParams;
 const [{data:locations},{data:classes}]=await Promise.all([
  supabase.from("locations").select("id,name").eq("is_active",true).order("name"),
  supabase.from("classes").select("id,title").eq("is_active",true).order("title"),
 ]);
 const locationId=(locations??[]).some(x=>x.id===params.location)?params.location:"";
 const classId=(classes??[]).some(x=>x.id===params.class)?params.class:"";
 let query=supabase.from("class_sessions").select("id,starts_at,ends_at,status,classes!inner(title,location_id,locations(name))").eq("status","scheduled").eq("classes.is_active",true).gte("starts_at",new Date().toISOString()).order("starts_at").limit(60);
 if(locationId) query=query.eq("classes.location_id",locationId);
 if(classId) query=query.eq("class_id",classId);
 const {data:sessions}=await query;
 const date=(v:string)=>new Date(v).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="Plan your next session" title="FIND YOUR TIME" description="Browse upcoming scheduled classes. Times are displayed in your local browser timezone; confirm details with the gym before travelling."/>
 <form method="get" className="mt-8 grid gap-3 rounded-[22px] bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
  <label className="text-xs font-bold">GYM LOCATION<select name="location" defaultValue={locationId} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All locations</option>{(locations??[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
  <label className="text-xs font-bold">CLASS TYPE<select name="class" defaultValue={classId} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All classes</option>{(classes??[]).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
  <button className="rounded-full bg-[#ee7640] px-6 py-3.5 text-xs font-black text-white">FILTER SCHEDULE</button>
 </form>
 <section className="mt-7 space-y-3">{(sessions??[]).map(s=>{const cls=Array.isArray(s.classes)?s.classes[0]:s.classes;const loc=Array.isArray(cls?.locations)?cls.locations[0]:cls?.locations;return <article key={s.id} className="flex flex-col justify-between gap-4 rounded-[22px] bg-white p-6 sm:flex-row sm:items-center"><div><p className="section-label text-[#ee7640]">{loc?.name??"KINETIC"}</p><h2 className="display-font mt-2 text-xl font-black">{cls?.title??"Class session"}</h2><p className="mt-2 text-xs text-black/45">{date(s.starts_at)} – {date(s.ends_at)}</p></div><span className="rounded-full bg-[#f3f2ef] px-4 py-2 text-[10px] font-bold uppercase">{s.status}</span></article>})}{!sessions?.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">No upcoming sessions match these filters. Try another location or class, or check back later.</p>}</section></div><PublicFooter/></main>
}
