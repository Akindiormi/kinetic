import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Dumbbell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { createWorkoutPlanAction, assignWorkoutAction } from "./actions";

export default async function StaffWorkoutLibraryPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  const {user,roles}=await getCurrentUserRoles();
  if(!user) redirect("/login");
  if(!hasAnyRole(roles,["owner","management","trainer"])) redirect("/app/staff");
  const supabase=await createClient();
  const [{data:locations},{data:plans},params]=await Promise.all([
    supabase.from("locations").select("id,name").eq("is_active",true).order("name"),
    supabase.from("workout_plans").select("id,title,description,difficulty,duration_minutes,away_friendly,is_published,created_at,locations(name)").order("created_at",{ascending:false}).limit(40),
    searchParams,
  ]);
  const notices:Record<string,string>={created:"Workout created and published. The submitting coach is recorded as reviewer.",invalid:"Check the title, duration, safety notes and at least one exercise.",error:"The workout could not be created. Check location access and the workout migration.", "exercise-error":"The workout draft was saved, but its exercise list failed. It remains unpublished.", "review-error":"The workout draft was saved but could not be published. Review it before trying again.","assign-invalid":"Choose a published workout and enter the member account email.","member-not-found":"No member account with that email was found at this location.","assign-error":"The workout could not be assigned. Confirm the member and location access.","assigned":"Workout assigned to the member."};
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">COACH WORKSPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">COACH-LED TRAINING</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">BUILD THE<br/>WORKOUT<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Publish structured gym or away-friendly sessions with clear equipment requirements and safety notes. Only publish plans that have been reviewed by a qualified coach.</p></section>
      {params.result&&notices[params.result]&&<p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
      <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_.9fr]">
        <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><div className="flex items-center gap-3"><Dumbbell className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">NEW WORKOUT</p><h2 className="display-font text-2xl font-black">CREATE A PLAN</h2></div></div>
          <form action={createWorkoutPlanAction} className="mt-6 grid gap-4">
            <label className="text-xs font-bold">LOCATION<select name="location_id" required className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm">{(locations??[]).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label className="text-xs font-bold">WORKOUT TITLE<input name="title" required maxLength={140} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <label className="text-xs font-bold">DESCRIPTION<textarea name="description" rows={3} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <div className="grid gap-3 sm:grid-cols-3"><label className="text-xs font-bold">ACTIVITY<input name="activity_type" defaultValue="general" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm"/></label><label className="text-xs font-bold">LEVEL<select name="difficulty" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="all_levels">All levels</option></select></label><label className="text-xs font-bold">MINUTES<input name="duration_minutes" type="number" min="5" max="240" defaultValue="30" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm"/></label></div>
            <label className="text-xs font-bold">EQUIPMENT (COMMA-SEPARATED)<input name="equipment_needed" placeholder="Dumbbells, mat, resistance band" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <label className="flex items-center gap-3 rounded-xl bg-[#f7f6f3] p-4 text-xs font-bold"><input type="checkbox" name="away_friendly" className="h-4 w-4 accent-[#ee7640]"/> SUITABLE FOR AWAY-FROM-GYM TRAINING</label>
            <label className="text-xs font-bold">EXERCISES (ONE PER LINE: NAME | INSTRUCTIONS)<textarea name="exercises" required rows={5} placeholder={"Bodyweight squat | Keep a comfortable range of motion\nIncline push-up | Use a stable raised surface"} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <label className="text-xs font-bold">SAFETY NOTES (REQUIRED)<textarea name="safety_notes" required rows={4} placeholder="Include setup, technique, when to stop, and any relevant limitations." className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
            <p className="text-xs leading-5 text-black/45">Submitting records you as the reviewing coach. Do not publish medical advice or workouts that have not been properly reviewed.</p>
            <button disabled={!locations?.length} className="orange-button pill px-5 py-4 text-xs font-extrabold disabled:opacity-40">CREATE AND PUBLISH WORKOUT</button>
          </form>
        </section>
        <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><p className="section-label text-[#ee7640]">ASSIGN A PLAN</p><h2 className="display-font mt-1 text-2xl font-black">SEND TO A MEMBER</h2><form action={assignWorkoutAction} className="mt-5 grid gap-3"><select name="workout_plan_id" required className="w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="">Choose published workout</option>{(plans??[]).filter(plan=>plan.is_published).map(plan=><option key={plan.id} value={plan.id}>{plan.title}</option>)}</select><input name="member_email" type="email" required placeholder="Member account email" className="w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/><button disabled={!(plans??[]).some(plan=>plan.is_published)} className="orange-button pill px-5 py-4 text-xs font-extrabold disabled:opacity-40">ASSIGN WORKOUT</button></form></section><section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><p className="section-label text-[#ee7640]">WORKOUT LIBRARY</p><h2 className="display-font mt-1 text-2xl font-black">PUBLISHED PLANS</h2><div className="mt-5 space-y-3">{(plans??[]).map(plan=><article key={plan.id} className="rounded-2xl bg-[#f7f6f3] p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold">{plan.title}</p><span className="text-[10px] font-bold text-black/45">{plan.is_published?"PUBLISHED":"DRAFT"}</span></div><p className="mt-1 text-xs text-black/50">{plan.duration_minutes} min · {plan.difficulty} · {plan.away_friendly?"Away-friendly":"Gym-based"}</p></article>)}{!plans?.length&&<p className="rounded-xl bg-[#f7f6f3] p-4 text-xs text-black/45">No workout plans have been created yet.</p>}</div></section>
      </div>
    </div>
  </main>;
}
