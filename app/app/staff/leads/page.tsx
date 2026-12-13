import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles,hasAnyRole } from "@/lib/auth/roles";
import { updatePublicLeadAction } from "@/app/contact/actions";

export default async function PublicLeadsPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
 const {user,roles}=await getCurrentUserRoles();if(!user)redirect("/login");
 if(!hasAnyRole(roles,["owner","management","reception","staff"]))redirect("/app/staff");
 const supabase=await createClient();
 const [{data:leads},params]=await Promise.all([
  supabase.from("public_leads").select("id,location_id,request_type,full_name,email,phone,message,status,created_at,locations(name)").order("created_at",{ascending:false}).limit(150),
  searchParams,
 ]);
 const notice=params.result==="saved"?"Lead status updated.":params.result==="error"?"Could not update this lead. Check your location access and database migration.":params.result==="invalid"?"Please choose a valid status.":null;
 const label=(v:string)=>v==="free_trial"?"Free trial request":"General enquiry";
 const statusLabel=(v:string)=>({new:"New",reviewing:"Reviewing",contacted:"Contacted",closed:"Closed"}[v]??v);
 return <main className="min-h-screen bg-[#f3f2ef]"><header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">PUBLIC LEADS</span></div></header><div className="container-wide py-9 md:py-12"><Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF WORKSPACE</Link><section className="mt-7 rounded-[28px] bg-[#161616] p-7 text-white md:p-9"><ClipboardList className="text-[#ee7640]"/><p className="section-label mt-4 text-[#ee7640]">VISITOR FOLLOW-UP</p><h1 className="display-font mt-2 text-4xl font-black md:text-5xl">NEW LEADS<span className="text-[#ee7640]">.</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/55">Review free-trial requests and general enquiries for the gym locations your role can access. Follow up using your normal contact process.</p></section>
 {notice&&<p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm">{notice}</p>}<p className="mt-7 text-xs font-bold text-black/45">{leads?.length??0} MOST RECENT SUBMISSIONS · MAX 150</p>
 <div className="mt-4 space-y-4">{(leads??[]).map(lead=>{const location=Array.isArray(lead.locations)?lead.locations[0]:lead.locations;return <article key={lead.id} className="rounded-[24px] bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-label text-[#ee7640]">{location?.name??"GYM LOCATION"} · {label(lead.request_type)}</p><h2 className="mt-2 text-lg font-bold">{lead.full_name}</h2><p className="mt-1 text-xs text-black/45">{new Date(lead.created_at).toLocaleString("en-US")}</p></div><span className="rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold uppercase">{statusLabel(lead.status)}</span></div><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm"><a className="font-semibold underline" href={"mailto:"+lead.email}>{lead.email}</a>{lead.phone&&<a className="font-semibold underline" href={"tel:"+lead.phone}>{lead.phone}</a>}</div>{lead.message&&<p className="mt-4 rounded-xl bg-[#f7f6f3] p-4 text-sm leading-6">{lead.message}</p>}<form action={updatePublicLeadAction} className="mt-5 flex flex-wrap gap-3"><input type="hidden" name="lead_id" value={lead.id}/><select name="status" defaultValue={lead.status} className="min-w-40 rounded-xl border border-black/10 bg-white px-3 py-3 text-sm"><option value="new">New</option><option value="reviewing">Reviewing</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select><button className="orange-button pill px-5 py-3 text-xs font-extrabold">UPDATE STATUS</button></form></article>})}{!leads?.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">No public enquiries have been submitted yet.</p>}</div></div></main>;
}
