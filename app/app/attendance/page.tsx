import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Activity } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function MemberAttendancePage() {
  const supabase=await createClient();
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user) redirect("/login");
  const {data:entries,error:entriesError}=await supabase.from("check_ins")
    .select("id,checked_in_at,method,locations(name,timezone)")
    .eq("user_id",user.id)
    .order("checked_in_at",{ascending:false})
    .limit(100);
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER SPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">YOUR ACTIVITY</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">SHOWING UP<br/>COUNTS<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">A personal record of the gym visits recorded against your account. Progress is about consistency that works for you.</p></section>
      <section className="mt-7 rounded-[26px] bg-white p-6 md:p-8"><div className="flex items-center gap-3"><Activity className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">ATTENDANCE HISTORY</p><h2 className="display-font mt-1 text-2xl font-black">YOUR RECENT VISITS</h2></div></div>
        {entriesError?<p role="alert" className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">Your attendance history could not be loaded right now.</p>:
        entries?.length?<div className="mt-6 divide-y divide-black/10">{entries.map(entry=>{
          const location=Array.isArray(entry.locations)?entry.locations[0]:entry.locations;
          const date=new Date(entry.checked_in_at);
          const timeZone=location?.timezone||"UTC";
          return <article key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="text-sm font-bold">{location?.name??"Gym visit"}</p><p className="mt-1 text-xs text-black/45">{new Intl.DateTimeFormat("en-US",{dateStyle:"full",timeStyle:"short",timeZone}).format(date)}</p></div><span className="rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold text-black/55">CHECKED IN</span></article>;
        })}</div>:<div className="mt-6 rounded-2xl bg-[#f7f6f3] p-6"><p className="text-sm font-bold">Your first visit is waiting.</p><p className="mt-2 text-sm leading-6 text-black/50">Once the gym records a check-in for your account, it will appear here.</p></div>}
      </section>
    </div>
  </main>;
}
