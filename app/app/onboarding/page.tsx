import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Target, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { saveMemberProfileAction } from "../profile-actions";

export default async function MemberOnboardingPage({ searchParams }: { searchParams: Promise<{ profile?: string }> }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const [{ data: profile }, { data: preferences }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    supabase.from("member_preferences").select("goals,preferred_activities,experience_level,available_time,equipment_preferences").eq("user_id", user.id).maybeSingle(),
    supabase.from("role_assignments").select("role").eq("user_id", user.id),
  ]);
  const roles = (roleRows ?? []).map((row) => row.role as string);
  if (roles.some((role) => ["owner","management","trainer","reception","staff"].includes(role))) redirect("/app");
  const time = preferences?.available_time && typeof preferences.available_time === "object" ? preferences.available_time as {days?:string[];preferred_time?:string} : {};
  const list = (value: unknown) => Array.isArray(value) ? value.join(", ") : "";
  const name = profile?.full_name || user.user_metadata?.full_name || "";
  const params = await searchParams;
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">GETTING STARTED</span></div></header>
    <div className="container-wide py-10 md:py-14">
      <section className="max-w-4xl overflow-hidden rounded-[30px] bg-[#161616] p-7 text-white md:p-10">
        <p className="section-label text-[#ee7640]">FIRST, LET&apos;S GET TO KNOW YOU</p>
        <h1 className="display-font mt-4 text-4xl font-black leading-[1.05] tracking-[-.08em] md:text-6xl">YOUR ROUTINE.<br/>YOUR STARTING POINT<span className="text-[#ee7640]">.</span></h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-white/55">A few details help your gym make your experience more useful. There are no perfect answers, and you can change these preferences whenever life changes.</p>
      </section>
      {params.profile === "invalid" && <p role="alert" className="mt-5 max-w-4xl rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Please check your name, phone number and experience level.</p>}
      {params.profile === "error" && <p role="alert" className="mt-5 max-w-4xl rounded-2xl bg-red-50 p-4 text-sm text-red-900">We could not save your details. Please try again.</p>}
      <section className="mt-7 max-w-4xl rounded-[26px] bg-white p-6 md:p-9">
        <div className="flex items-center gap-3"><UserRound className="text-[#ee7640]" size={22}/><div><p className="section-label text-[#ee7640]">MEMBER PROFILE</p><h2 className="display-font text-2xl font-black">MAKE IT YOURS.</h2></div></div>
        <form action={saveMemberProfileAction} className="mt-7 grid gap-5">
          <input type="hidden" name="return_to" value="/app/onboarding"/>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-bold">FULL NAME<input name="full_name" required maxLength={120} defaultValue={name} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
            <label className="text-xs font-bold">PHONE (OPTIONAL)<input name="phone" type="tel" maxLength={30} defaultValue={profile?.phone ?? ""} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          </div>
          <label className="text-xs font-bold">WHAT WOULD YOU LIKE TO WORK TOWARDS?<input name="goals" defaultValue={list(preferences?.goals)} placeholder="Build strength, improve mobility, feel fitter" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          <label className="text-xs font-bold">WHICH ACTIVITIES DO YOU ENJOY?<input name="preferred_activities" defaultValue={list(preferences?.preferred_activities)} placeholder="Strength training, cycling, yoga" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-bold">YOUR EXPERIENCE LEVEL<select name="experience_level" defaultValue={preferences?.experience_level ?? ""} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"><option value="">Choose if you like</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <label className="text-xs font-bold">WHEN DO YOU PREFER TO TRAIN?<input name="available_time" defaultValue={time.preferred_time ?? ""} placeholder="Mornings, evenings, flexible" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          </div>
          <label className="text-xs font-bold">WHICH DAYS USUALLY WORK FOR YOU?<input name="available_days" defaultValue={list(time.days)} placeholder="Monday, Wednesday, Saturday" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          <label className="text-xs font-bold">EQUIPMENT YOU PREFER OR HAVE ACCESS TO<input name="equipment_preferences" defaultValue={list(preferences?.equipment_preferences)} placeholder="Free weights, resistance bands, machines" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
          <p className="rounded-2xl bg-[#f3f2ef] p-4 text-xs leading-6 text-black/50"><Target className="mr-2 inline text-[#ee7640]" size={15}/>This is about supporting your routine, not judging your fitness or comparing you with anyone else. You can leave optional answers blank.</p>
          <button className="orange-button pill inline-flex items-center justify-center gap-3 px-6 py-4 text-xs font-extrabold">SAVE AND CONTINUE <ArrowUpRight size={16}/></button>
        </form>
      </section>
    </div>
  </main>;
}
