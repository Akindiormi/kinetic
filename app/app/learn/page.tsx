import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark, Clock3, Dumbbell, Play, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const categoryLabels: Record<string,string> = {
  beginner:"Beginner", strength:"Strength", muscle_building:"Muscle building", weight_loss:"Weight loss",
  cardio:"Cardio", mobility:"Mobility", flexibility:"Flexibility", nutrition:"Nutrition", general:"General",
};

export default async function MemberLearningHubPage({searchParams}:{searchParams:Promise<{q?:string;category?:string}>}) {
  const supabase = await createClient();
  const {data:{user},error} = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const params = await searchParams;
  const [{data:memberships},{data:favorites},{data:progress}] = await Promise.all([
    supabase.from("role_assignments").select("location_id").eq("user_id",user.id).eq("role","member"),
    supabase.from("fitness_tutorial_favorites").select("tutorial_id").eq("user_id",user.id),
    supabase.from("fitness_tutorial_progress").select("tutorial_id,completed_at").eq("user_id",user.id),
  ]);
  const locationIds = [...new Set((memberships??[]).map(x=>x.location_id).filter((x):x is string=>Boolean(x)))];
  let query = supabase.from("fitness_tutorials").select("id,title,category,description,difficulty,duration_seconds,video_provider,provider_video_id,is_ai_generated,target_muscles,locations(name)")
    .eq("status","published").in("location_id",locationIds.length?locationIds:["00000000-0000-0000-0000-000000000000"]).order("created_at",{ascending:false}).limit(100);
  if (params.category && categoryLabels[params.category]) query = query.eq("category",params.category);
  const {data:tutorials} = await query;
  const search = (params.q??"").trim().toLowerCase();
  const filtered = (tutorials??[]).filter(t=>!search || [t.title,t.description,t.category,...(t.target_muscles??[])].join(" ").toLowerCase().includes(search));
  const favoriteIds = new Set((favorites??[]).map(x=>x.tutorial_id));
  const completedIds = new Set((progress??[]).filter(x=>x.completed_at).map(x=>x.tutorial_id));
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER LEARNING</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><div className="flex items-center gap-2 text-[#ee7640]"><Sparkles size={17}/><p className="section-label">KINETIC LEARNING HUB</p></div><h1 className="display-font mt-4 text-4xl font-black tracking-[-.08em] md:text-6xl">LEARN THE<br/>MOVEMENT<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Watch trainer-reviewed tutorials, learn proper technique and build confidence before your next session.</p><div className="mt-7 flex flex-wrap gap-5 text-xs font-bold text-white/65"><span>{tutorials?.length??0} LESSONS AVAILABLE</span><span>{completedIds.size} COMPLETED</span><span>{favoriteIds.size} SAVED</span></div></section>
      <form className="mt-7 grid gap-3 rounded-[22px] bg-white p-4 sm:grid-cols-[1fr_220px_auto]"><input name="q" defaultValue={params.q??""} placeholder="Search exercises, muscles or topics..." className="min-w-0 rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/><select name="category" defaultValue={params.category??""} className="rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">All categories</option>{Object.entries(categoryLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><button className="rounded-full bg-[#161616] px-6 py-3 text-xs font-bold text-white">SEARCH</button></form>
      <section className="mt-9"><div className="flex items-end justify-between gap-3"><div><p className="section-label text-[#ee7640]">YOUR LIBRARY</p><h2 className="display-font mt-2 text-3xl font-black">TRAIN SMARTER</h2></div><span className="text-xs text-black/40">{filtered.length} RESULTS</span></div>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(t=><Link key={t.id} href={`/app/learn/${t.id}`} className="group overflow-hidden rounded-[24px] bg-white transition-transform hover:-translate-y-1"><div className="relative flex aspect-video items-center justify-center bg-[#191919]"><div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(238,118,64,.32),transparent_55%)]"/><div className="relative flex size-14 items-center justify-center rounded-full bg-[#ee7640] text-black"><Play size={22} fill="currentColor"/></div><span className="absolute bottom-4 left-4 rounded-full bg-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">{categoryLabels[t.category]??"General"}</span>{favoriteIds.has(t.id)&&<span className="absolute right-4 top-4 rounded-full bg-white p-2 text-[#ee7640]"><Bookmark size={15} fill="currentColor"/></span>}{completedIds.has(t.id)&&<span className="absolute right-4 bottom-4 rounded-full bg-[#ee7640] px-3 py-2 text-[10px] font-bold text-black">COMPLETED</span>}</div><div className="p-5"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-black/40"><span>{t.difficulty.replaceAll("_"," ")}</span><span>·</span><span className="inline-flex items-center gap-1"><Clock3 size={12}/>{t.duration_seconds?Math.ceil(t.duration_seconds/60)+" min":"Video lesson"}</span>{t.is_ai_generated&&<><span>·</span><span className="inline-flex items-center gap-1 text-[#ee7640]"><Sparkles size={11}/> AI FILM</span></>}</div><h3 className="display-font mt-3 text-xl font-black tracking-[-.04em] group-hover:text-[#ee7640]">{t.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-black/50">{t.description}</p><div className="mt-4 flex items-center justify-between border-t border-black/5 pt-4 text-[10px] font-bold text-black/40"><span className="inline-flex items-center gap-1"><Dumbbell size={12}/>{(t.target_muscles??[]).slice(0,2).join(" · ")||"Exercise education"}</span><span>{t.locations?.[0]?.name??"KINETIC"}</span></div></div></Link>)}</div>
        {!filtered.length&&<div className="mt-5 rounded-[24px] bg-white p-8 text-center"><Dumbbell className="mx-auto text-[#ee7640]" size={28}/><h3 className="display-font mt-4 text-xl font-black">NO LESSONS FOUND</h3><p className="mt-2 text-sm text-black/45">Try another search or category. New tutorials appear here after your gym approves them.</p></div>}
      </section>
    </div>
  </main>;
}
