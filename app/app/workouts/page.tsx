import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Dumbbell, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { logWorkoutSessionAction } from "./actions";
import { SetLogger } from "./set-logger";

export default async function MemberWorkoutsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const params = await searchParams;
  const supabase=await createClient();
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user) redirect("/login");
  const [{data:assigned},{data:preferences}] = await Promise.all([
    supabase.from("member_workout_assignments")
      .select("id,starts_on,status,member_notes,workout_plans(id,title,description,activity_type,difficulty,duration_minutes,away_friendly,equipment_needed,safety_notes,workout_exercises(id,name,instructions,sets,reps,duration_seconds,rest_seconds,sort_order))")
      .eq("member_id",user.id).eq("status","active").order("created_at",{ascending:false}),
    supabase.from("member_preferences").select("preferred_activities,experience_level,equipment_preferences").eq("user_id",user.id).maybeSingle(),
  ]);
  // Up next: the assigned plan you have gone longest without doing.
  const [{data:sessions},{data:setDays}] = await Promise.all([
    supabase.from("member_workout_sessions").select("assignment_id,completed_at").eq("member_id",user.id).order("completed_at",{ascending:false}).limit(200),
    supabase.from("workout_set_logs").select("exercise_id,performed_on").order("performed_on",{ascending:false}).limit(500),
  ]);
  const upNext=(assigned??[]).flatMap(a=>{
    const plan=[a.workout_plans].flat()[0];
    if(!plan) return [];
    const ids=new Set((plan.workout_exercises??[]).map(e=>e.id));
    const dates=[sessions?.find(x=>x.assignment_id===a.id)?.completed_at.slice(0,10), setDays?.find(x=>ids.has(x.exercise_id))?.performed_on].filter((d):d is string=>Boolean(d)).sort();
    return [{id:a.id,title:plan.title,minutes:plan.duration_minutes,last:dates.at(-1)??""}];
  }).sort((a,b)=>a.last.localeCompare(b.last))[0];
  const {data:memberLocations}=await supabase.from("role_assignments")
    .select("location_id").eq("user_id",user.id).eq("role","member").not("location_id","is",null);
  const locationIds=[...new Set((memberLocations??[]).map(item=>item.location_id).filter((id):id is string=>Boolean(id)))];
  const {data:library}=await supabase.from("workout_plans")
    .select("id,title,description,activity_type,difficulty,duration_minutes,away_friendly,equipment_needed,safety_notes,workout_exercises(id,name,instructions,sets,reps,duration_seconds,rest_seconds,sort_order)")
    .eq("is_published",true).in("location_id",locationIds.length?locationIds:["00000000-0000-0000-0000-000000000000"])
    .order("created_at",{ascending:false}).limit(30);
  const assignedIds=new Set((assigned??[]).map(a=>[a.workout_plans].flat()[0]?.id).filter(Boolean));
  const recommendations=(library??[]).filter(plan=>!assignedIds.has(plan.id));
  const equipmentList=(value:unknown)=>Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"&&item.trim().length>0):[];
  const activities=Array.isArray(preferences?.preferred_activities)?preferences.preferred_activities.join(", "):"";
  const equipment=Array.isArray(preferences?.equipment_preferences)?preferences.equipment_preferences.join(", "):"";
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER SPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">YOUR TRAINING</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">MOVE YOUR<br/>WAY<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Workouts selected by your gym team. Plans marked for away-from-gym use include equipment guidance and safety notes.</p></section>
      {params.result && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{({logged:"Workout session saved. Your trainer can now see your progress.", "log-invalid":"Check your session details and try again.", "log-unavailable":"That workout is no longer active. Refresh your workout list.", "log-error":"We could not save the session. Please try again."} as Record<string,string>)[params.result] ?? "Your request could not be completed."}</p>}
      <section className="mt-7 rounded-[26px] bg-white p-6 md:p-8"><p className="section-label text-[#ee7640]">YOUR PREFERENCES</p><p className="mt-2 text-sm leading-6 text-black/55">Activities: {activities||"Not set"} · Equipment: {equipment||"Not set"} · Experience: {preferences?.experience_level||"Not set"}</p><Link href="/app" className="mt-3 inline-flex text-xs font-bold text-[#ee7640]">UPDATE MY PROFILE</Link></section>
      {upNext&&<a href={"#plan-"+upNext.id} className="mt-6 block rounded-[24px] bg-[#ee7640] p-6 text-[#161616]"><p className="text-xs font-bold">UP NEXT</p><p className="display-font mt-2 text-2xl">{upNext.title}</p><p className="mt-2 text-sm">{upNext.minutes} min · {upNext.last?"Last done "+new Date(upNext.last+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"Not done yet"}</p><p className="mt-4 text-sm font-bold underline">Go to workout</p></a>}
        <section className="mt-9"><p className="section-label text-[#ee7640]">ASSIGNED TO YOU</p><h2 className="display-font mt-2 text-3xl font-black tracking-[-.06em]">YOUR WORKOUTS</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">{(assigned??[]).map((assignment)=>{
          const plan=[assignment.workout_plans].flat()[0];
          if(!plan)return null;
          const exercises=Array.isArray(plan.workout_exercises)?plan.workout_exercises:[];
          return <article key={assignment.id} id={"plan-"+assignment.id} className="scroll-mt-24 rounded-[24px] bg-white p-6"><div className="flex items-center justify-between gap-3"><Dumbbell className="text-[#ee7640]"/>{plan.away_friendly&&<span className="rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold">AWAY-FRIENDLY</span>}</div><h3 className="display-font mt-5 text-2xl font-black">{plan.title}</h3><p className="mt-2 text-sm leading-6 text-black/55">{plan.description}</p><p className="mt-3 text-xs font-bold text-black/45">{plan.duration_minutes} MIN · {plan.difficulty.toUpperCase()} · {plan.activity_type.toUpperCase()}</p><p className="mt-2 text-xs text-black/45">ASSIGNED {new Date(assignment.starts_on+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})} · {exercises.length} EXERCISES</p>{assignment.member_notes&&<div className="mt-4 rounded-xl border border-[#ee7640]/20 p-4"><p className="text-xs font-bold">NOTE FROM YOUR COACH</p><p className="mt-2 text-xs leading-5 text-black/55">{assignment.member_notes}</p></div>}<div className="mt-4 rounded-xl bg-[#f7f6f3] p-4"><p className="text-xs font-bold">EQUIPMENT</p><p className="mt-2 text-xs leading-5 text-black/55">{equipmentList(plan.equipment_needed).join(", ")||"No equipment details listed"}</p></div><div className="mt-5 space-y-3"><p className="text-xs font-bold text-black/45">SESSION PLAN · FOLLOW THE ORDER BELOW</p>{[...exercises].sort((a,b)=>a.sort_order-b.sort_order).map((ex,index)=><div key={ex.id} className="rounded-xl bg-[#f7f6f3] p-4"><p className="text-[10px] font-bold text-[#ee7640]">EXERCISE {index+1}</p><p className="mt-1 text-sm font-bold">{ex.name}</p><p className="mt-1 text-xs text-black/55">{[ex.sets?ex.sets+" sets":null,ex.reps,ex.duration_seconds?Math.round(ex.duration_seconds/60)+" min":null,ex.rest_seconds?"Rest "+ex.rest_seconds+" sec":null].filter(Boolean).join(" · ")}</p>{ex.instructions&&<p className="mt-2 text-xs leading-5 text-black/50">{ex.instructions}</p>}<SetLogger exerciseId={ex.id}/></div>)}</div><div className="mt-5 rounded-xl border border-[#ee7640]/20 p-4"><p className="text-xs font-bold">SAFETY NOTES</p><p className="mt-2 text-xs leading-5 text-black/55">{plan.safety_notes}</p></div><form action={logWorkoutSessionAction} className="mt-5 rounded-2xl bg-[#161616] p-5 text-white"><input type="hidden" name="assignment_id" value={assignment.id}/><p className="section-label text-[#ee7640]">SESSION CHECK-IN</p><p className="mt-2 text-sm font-bold">Finished this workout?</p><div className="mt-3 grid grid-cols-2 gap-3"><label className="text-[10px] font-bold text-white/55">MINUTES<input name="duration_minutes" type="number" min="1" max="600" placeholder="Optional" className="mt-2 w-full rounded-lg bg-white/10 px-3 py-3 text-sm text-white outline-none"/></label><label className="text-[10px] font-bold text-white/55">EFFORT (1–10)<input name="effort_rating" type="number" min="1" max="10" placeholder="Optional" className="mt-2 w-full rounded-lg bg-white/10 px-3 py-3 text-sm text-white outline-none"/></label></div><label className="mt-3 block text-[10px] font-bold text-white/55">NOTES FOR YOUR TRAINER<textarea name="notes" maxLength={1000} rows={2} placeholder="How did it feel? Any issues or progress?" className="mt-2 w-full rounded-lg bg-white/10 px-3 py-3 text-sm text-white outline-none"/></label><button className="orange-button pill mt-4 w-full px-4 py-3 text-xs font-extrabold">LOG COMPLETED WORKOUT</button></form></article>;
        })}{!assigned?.length&&<p className="rounded-[24px] bg-white p-7 text-sm text-black/50">Your coach has not assigned a workout yet. Published plans will appear below for you to explore.</p>}</div>
      </section>
      <section className="mt-10"><p className="section-label text-[#ee7640]">GYM WORKOUT LIBRARY</p><h2 className="display-font mt-2 text-3xl font-black tracking-[-.06em]">FIND YOUR NEXT SESSION</h2><div className="mt-5 grid gap-4 md:grid-cols-2">{recommendations.map(plan=><article key={plan.id} className="rounded-[24px] bg-white p-6"><div className="flex items-center justify-between"><Dumbbell className="text-[#ee7640]"/>{plan.away_friendly&&<span className="flex items-center gap-1 rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold"><MapPin size={12}/> AWAY-FRIENDLY</span>}</div><h3 className="display-font mt-5 text-xl font-black">{plan.title}</h3><p className="mt-2 text-sm leading-6 text-black/55">{plan.description}</p><p className="mt-3 text-xs font-bold text-black/45">{plan.duration_minutes} MIN · {plan.difficulty.toUpperCase()} · {plan.activity_type.toUpperCase()}</p><p className="mt-3 text-xs text-black/50">{Array.isArray(plan.workout_exercises)?plan.workout_exercises.length:0} EXERCISES</p><div className="mt-4 rounded-xl bg-[#f7f6f3] p-4"><p className="text-xs font-bold">EQUIPMENT</p><p className="mt-2 text-xs leading-5 text-black/55">{equipmentList(plan.equipment_needed).join(", ")||"No equipment details listed"}</p></div><p className="mt-4 text-xs leading-5 text-black/55">Safety: {plan.safety_notes}</p></article>)}{!recommendations.length&&<p className="rounded-[24px] bg-white p-7 text-sm text-black/50">No other published workouts are available yet.</p>}</div></section>
    </div>
  </main>;
}
