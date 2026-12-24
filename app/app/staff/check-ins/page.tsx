import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { recordCheckInAction } from "./actions";

export default async function StaffCheckInsPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","reception","staff"])) redirect("/app");
  const supabase=await createClient();
  const [{data:locations},{data:recent},params]=await Promise.all([
    supabase.from("locations").select("id,name").eq("is_active",true).order("name"),
    supabase.from("check_ins").select("id,checked_in_at,method,location_id,locations(name)").order("checked_in_at",{ascending:false}).limit(30),
    searchParams,
  ]);
  const messages:Record<string,string>={ "checked-in":"Member check-in recorded.","disabled":"The owner has not enabled this check-in method.","not-found":"No member account with that email was found at this location.","invalid":"Enter a member email and choose a valid method.","error":"We could not record the check-in. Confirm the location policy and your access." };
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">STAFF WORKSPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">FRONT DESK</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">MEMBER<br/>CHECK-IN<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Record a member arrival at an active location. The selected method must be enabled by the gym owner.</p></section>
      {params.result&&messages[params.result]&&<p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{messages[params.result]}</p>}
      <div className="mt-7 grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><div className="flex items-center gap-3"><ClipboardCheck className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">NEW ATTENDANCE</p><h2 className="display-font text-2xl font-black">CHECK IN A MEMBER</h2></div></div>
          <form action={recordCheckInAction} className="mt-6 grid gap-4">
            <label className="text-xs font-bold">GYM LOCATION<select name="location_id" required className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm">{(locations??[]).map(location=><option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
            <label className="text-xs font-bold">MEMBER ACCOUNT EMAIL<input type="email" name="member_email" required placeholder="member@example.com" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <label className="text-xs font-bold">CHECK-IN METHOD<select name="method" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="staff_search">Member email lookup</option><option value="manual">Manual staff check-in</option></select></label>
            <button disabled={!locations?.length} className="orange-button pill px-5 py-4 text-xs font-extrabold disabled:opacity-40">RECORD CHECK-IN</button>
          </form>
        </section>
        <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><p className="section-label text-[#ee7640]">RECENT ATTENDANCE</p><h2 className="display-font mt-1 text-2xl font-black">LATEST CHECK-INS</h2><div className="mt-5 space-y-3">{(recent??[]).length?(recent??[]).map((entry)=><article key={entry.id} className="flex items-center justify-between gap-4 rounded-2xl bg-[#f7f6f3] p-4"><div><p className="text-sm font-bold">{entry.locations?.[0]?.name??"GYM LOCATION"}</p><p className="mt-1 text-xs text-black/45">{new Date(entry.checked_in_at).toLocaleString("en-US",{dateStyle:"medium",timeStyle:"short"})}</p></div><span className="rounded-full bg-white px-3 py-2 text-[10px] font-bold">{entry.method.replace("_"," ").toUpperCase()}</span></article>):<p className="rounded-xl bg-[#f7f6f3] p-4 text-xs text-black/45">No attendance records yet.</p>}</div></section>
      </div>
    </div>
  </main>;
}
