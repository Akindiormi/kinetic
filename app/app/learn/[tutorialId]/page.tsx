import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Bookmark, CheckCircle2, Clock3, Dumbbell, ShieldCheck, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { completeTutorialAction, toggleTutorialFavoriteAction } from "../actions";

function getSafeEmbedUrl(provider: string, id: string) {
  if (provider === "youtube" && /^[A-Za-z0-9_-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
  if (provider === "vimeo" && /^\d{6,12}$/.test(id)) return `https://player.vimeo.com/video/${id}`;
  if (provider === "mux" && /^[A-Za-z0-9_-]{10,80}$/.test(id)) return `https://player.mux.com/${id}`;
  if (provider === "cloudflare_stream" && /^[a-f0-9]{32}$/i.test(id)) return `https://customer-${id.slice(0,8)}.cloudflarestream.com/${id}/iframe`;
  return null;
}

export default async function FitnessTutorialDetailPage({params,searchParams}:{params:Promise<{tutorialId:string}>;searchParams:Promise<{result?:string}>}) {
  const [{tutorialId},{result},supabase] = await Promise.all([params,searchParams,createClient()]);
  const {data:{user},error} = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const [{data:tutorial},{data:favorite},{data:progress}] = await Promise.all([
    supabase.from("fitness_tutorials").select("id,title,category,description,difficulty,duration_seconds,video_provider,provider_video_id,instructions,common_mistakes,safety_notes,equipment_needed,target_muscles,is_ai_generated,locations(name)").eq("id",tutorialId).eq("status","published").maybeSingle(),
    supabase.from("fitness_tutorial_favorites").select("id").eq("user_id",user.id).eq("tutorial_id",tutorialId).maybeSingle(),
    supabase.from("fitness_tutorial_progress").select("completed_at").eq("user_id",user.id).eq("tutorial_id",tutorialId).maybeSingle(),
  ]);
  if (!tutorial) notFound();
  const embedUrl = getSafeEmbedUrl(tutorial.video_provider,tutorial.provider_video_id);
  const equipment = Array.isArray(tutorial.equipment_needed)?tutorial.equipment_needed:[];
  const muscles = Array.isArray(tutorial.target_muscles)?tutorial.target_muscles:[];
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">FITNESS EDUCATION</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/learn" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> ALL TUTORIALS</Link>
      {result==="completed"&&<p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm text-green-700">Lesson marked as completed. Nice work.</p>}
      <section className="mt-7 overflow-hidden rounded-[28px] bg-[#161616]">
        {embedUrl?<div className="aspect-video w-full bg-black"><iframe src={embedUrl} title={tutorial.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/></div>:<div className="flex aspect-video items-center justify-center text-center text-white/60"><div><p className="section-label text-[#ee7640]">VIDEO UNAVAILABLE</p><p className="mt-3 text-sm">The saved video ID could not be validated for its provider.</p></div></div>}
        <div className="p-6 text-white md:p-9"><div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-white/45"><span>{tutorial.category.replaceAll("_"," ")}</span><span>·</span><span>{tutorial.difficulty.replaceAll("_"," ")}</span>{tutorial.duration_seconds&&<><span>·</span><span className="inline-flex items-center gap-1"><Clock3 size={12}/>{Math.ceil(tutorial.duration_seconds/60)} MIN</span></>}{tutorial.is_ai_generated&&<span className="inline-flex items-center gap-1 text-[#ee7640]"><Sparkles size={12}/> AI-GENERATED</span>}</div><h1 className="display-font mt-4 text-3xl font-black tracking-[-.06em] md:text-5xl">{tutorial.title}</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-white/55">{tutorial.description}</p><div className="mt-6 flex flex-wrap gap-3"><form action={toggleTutorialFavoriteAction}><input type="hidden" name="tutorial_id" value={tutorial.id}/><button className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-xs font-bold">{favorite?<CheckCircle2 size={15}/>:<Bookmark size={15}/>} {favorite?"SAVED TO FAVOURITES":"SAVE LESSON"}</button></form><form action={completeTutorialAction}><input type="hidden" name="tutorial_id" value={tutorial.id}/><button className="inline-flex items-center gap-2 rounded-full bg-[#ee7640] px-5 py-3 text-xs font-bold text-black"><CheckCircle2 size={15}/>{progress?.completed_at?"COMPLETED":"MARK AS COMPLETED"}</button></form></div></div>
      </section>
      <div className="mt-7 grid gap-5 lg:grid-cols-[1.3fr_.7fr]">
        <section className="rounded-[24px] bg-white p-6 md:p-8"><p className="section-label text-[#ee7640]">THE TECHNIQUE</p><h2 className="display-font mt-2 text-2xl font-black">STEP-BY-STEP INSTRUCTIONS</h2><div className="mt-5 whitespace-pre-line text-sm leading-7 text-black/65">{tutorial.instructions}</div>{tutorial.common_mistakes&&<div className="mt-7 rounded-2xl bg-[#fff3ec] p-5"><p className="text-xs font-bold text-[#b84f20]">COMMON MISTAKES TO AVOID</p><p className="mt-3 whitespace-pre-line text-sm leading-6 text-black/60">{tutorial.common_mistakes}</p></div>}</section>
        <div className="space-y-5"><section className="rounded-[24px] bg-white p-6"><div className="flex items-center gap-2"><Dumbbell className="text-[#ee7640]" size={18}/><h2 className="text-sm font-bold">EQUIPMENT</h2></div><p className="mt-4 text-sm leading-6 text-black/55">{equipment.length?equipment.join(", "):"No equipment specified."}</p>{muscles.length>0&&<><div className="my-5 border-t border-black/5"/><p className="text-xs font-bold">TARGET MUSCLES</p><p className="mt-3 text-sm leading-6 text-black/55">{muscles.join(", ")}</p></>}</section><section className="rounded-[24px] bg-white p-6"><div className="flex items-center gap-2"><ShieldCheck className="text-[#ee7640]" size={18}/><h2 className="text-sm font-bold">SAFETY FIRST</h2></div><p className="mt-4 whitespace-pre-line text-sm leading-6 text-black/55">{tutorial.safety_notes}</p><p className="mt-4 text-xs leading-5 text-black/40">Stop if you feel pain, dizziness or unusual discomfort. Ask a qualified trainer to check your form if you are unsure.</p></section></div>
      </div>
    </div>
  </main>;
}
