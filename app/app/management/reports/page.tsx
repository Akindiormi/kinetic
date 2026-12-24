import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft,BarChart3,CalendarCheck,ClipboardList,Users,UserCheck,Inbox } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles,hasAnyRole } from "@/lib/auth/roles";

export default async function ManagementReportsPage(){
 const {user,roles}=await getCurrentUserRoles();
 if(!user)redirect("/login");
 if(!hasAnyRole(roles,["owner","management"]))redirect("/app/staff");
 const supabase=await createClient();
 const since=new Date(Date.now()-30*24*60*60*1000).toISOString();
 const now=new Date().toISOString();
 const [members,checkIns,bookings,pendingBookings,requests,tasks,completedTasks]=await Promise.all([
  supabase.from("role_assignments").select("user_id",{count:"exact",head:true}).eq("role","member"),
  supabase.from("check_ins").select("id",{count:"exact",head:true}).gte("checked_in_at",since),
  supabase.from("class_sessions").select("id",{count:"exact",head:true}).eq("status","scheduled").gte("starts_at",now),
  supabase.from("bookings").select("id",{count:"exact",head:true}).eq("status","requested"),
  supabase.from("membership_requests").select("id",{count:"exact",head:true}).eq("status","new"),
  supabase.from("staff_tasks").select("id",{count:"exact",head:true}).neq("status","completed"),
  supabase.from("staff_tasks").select("id",{count:"exact",head:true}).eq("status","completed").gte("updated_at",since),
 ]);
 const cards=[
  {label:"MEMBER ROLE ASSIGNMENTS",value:members.count,icon:Users,detail:"Across locations visible to your role"},
  {label:"CHECK-INS · 30 DAYS",value:checkIns.count,icon:UserCheck,detail:"Recorded member arrivals"},
  {label:"UPCOMING SESSIONS",value:bookings.count,icon:CalendarCheck,detail:"Scheduled sessions from now"},
  {label:"BOOKING REQUESTS",value:pendingBookings.count,icon:Inbox,detail:"Awaiting staff decision"},
  {label:"NEW MEMBERSHIP ENQUIRIES",value:requests.count,icon:ClipboardList,detail:"Awaiting first review"},
  {label:"OPEN STAFF TASKS",value:tasks.count,icon:ClipboardList,detail:"All tasks not marked completed"},
  {label:"TASKS COMPLETED · 30 DAYS",value:completedTasks.count,icon:BarChart3,detail:"Recently completed operational tasks"},
 ];
 const hasErrors=[members,checkIns,bookings,pendingBookings,requests,tasks,completedTasks].some(x=>x.error);
 return <main className="min-h-screen bg-[#f3f2ef]"><header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MANAGEMENT REPORTS</span></div></header><div className="container-wide py-9 md:py-12"><Link href="/app/management" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MANAGEMENT HOME</Link><section className="mt-7 rounded-[28px] bg-[#161616] p-7 text-white md:p-10"><BarChart3 className="text-[#ee7640]"/><p className="section-label mt-4 text-[#ee7640]">OPERATIONS SNAPSHOT</p><h1 className="display-font mt-2 text-4xl font-black md:text-6xl">SEE THE<br/>WHOLE PICTURE<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-6 text-white/55">A location-scoped operational snapshot based on the records your management role is allowed to see. Attendance and completed-task figures cover the last 30 days.</p></section>{hasErrors&&<p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm">Some figures could not be loaded. Check the required migrations and your location permissions; unavailable figures are shown as dashes.</p>}<section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(card=><article key={card.label} className="rounded-[22px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><card.icon className="text-[#ee7640]"/><p className="mt-5 text-[10px] font-extrabold tracking-wider text-black/45">{card.label}</p><p className="display-font mt-2 text-4xl font-black">{card.value??"—"}</p><p className="mt-2 text-xs text-black/40">{card.detail}</p></article>)}</section><p className="mt-7 text-xs leading-5 text-black/40">This is an operational report, not a financial statement. Payment and revenue reporting will remain restricted to owner-authorized roles and will be added after payment processing and reconciliation are implemented.</p></div></main>;
}
