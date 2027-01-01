import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { saveCheckInPolicyAction } from "./actions";

export default async function CheckInSettingsPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner"])) redirect("/app/management");
  const supabase=await createClient();
  const [{data:locations},{data:policies},params]=await Promise.all([
    supabase.from("locations").select("id,name").eq("is_active",true).order("name"),
    supabase.from("policy_settings").select("location_id,enabled,configuration").eq("policy_key","check_in"),
    searchParams,
  ]);
  const notice=params.result==="saved"?"Check-in policy saved.":params.result==="error"?"We could not save the policy. Check your owner access and database setup.":params.result==="invalid"?"Enable at least one method or turn check-in off.":null;
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">OWNER WORKSPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/management" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MANAGEMENT HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">OWNER CONTROLS</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">CHECK-IN<br/>RULES<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Choose which front-desk attendance methods are available at each location. Check-in is off until the owner enables it.</p></section>
      {notice&&<p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notice}</p>}
      <div className="mt-7 grid gap-5">{(locations??[]).map(location=>{
        const policy=(policies??[]).find(p=>p.location_id===location.id);
        const config=(policy?.configuration??{}) as {enabled_methods?:string[]};
        const methods=config.enabled_methods??["staff_search","manual"];
        return <section key={location.id} className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8">
          <div className="flex items-center gap-3"><Settings2 className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">LOCATION POLICY</p><h2 className="display-font mt-1 text-2xl font-black">{location.name}</h2></div></div>
          <form action={saveCheckInPolicyAction} className="mt-6 grid gap-4">
            <input type="hidden" name="location_id" value={location.id}/>
            <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="enabled" defaultChecked={policy?.enabled??false} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Enable front-desk check-in</strong><span className="mt-1 block text-xs leading-5 text-black/50">Staff can record a member arrival using an enabled method.</span></span></label>
            <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="staff_search" defaultChecked={methods.includes("staff_search")} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Member email lookup</strong><span className="mt-1 block text-xs leading-5 text-black/50">Front desk finds the member using their account email.</span></span></label>
            <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="manual" defaultChecked={methods.includes("manual")} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Manual staff check-in</strong><span className="mt-1 block text-xs leading-5 text-black/50">Staff confirms the member identity and records attendance manually.</span></span></label>
            <label className="mt-3 flex gap-3 rounded-2xl border border-black/10 p-4"><input type="checkbox" name="qr" defaultChecked={methods.includes("qr")} className="size-4"/><span><strong className="block text-sm">QR check-in</strong><span className="text-xs text-black/60">Members scan a code that changes every minute.</span></span></label><Link href="/check-in" className="mt-3 inline-flex text-sm font-bold underline">Open the front desk QR screen</Link>
            <button className="orange-button pill px-6 py-4 text-xs font-extrabold sm:w-fit">SAVE CHECK-IN POLICY</button>
          </form>
        </section>;
      })}{!locations?.length&&<p className="rounded-[24px] border border-black/[0.04] bg-white p-7 shadow-[0_8px_28px_rgba(22,22,22,.035)] text-sm text-black/50">Create an active location before configuring check-in.</p>}</div>
    </div>
  </main>;
}
