import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Activity, CalendarCheck2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

type TrainerMember = {
  member_id: string;
  full_name: string;
  email: string;
  active_workouts: number;
  completed_sessions: number;
  last_session_at: string | null;
};

export default async function TrainerClientsPage() {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["trainer"])) redirect("/app");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_trainer_members");
  const members = (data ?? []) as TrainerMember[];

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl">
        <div className="container-wide flex h-[72px] items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <span className="section-label text-black/45">TRAINER WORKSPACE</span>
        </div>
      </header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF HOME</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10">
          <p className="section-label text-[#ee7640]">COACHING RELATIONSHIPS</p>
          <h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">YOUR<br/>ATHLETES<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/55">A private roster of members you have assigned workouts to, with a snapshot of their active programmes and logged training sessions.</p>
        </section>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><Users className="text-[#ee7640]"/><p className="display-font mt-5 text-3xl font-black">{members.length}</p><p className="mt-1 text-xs text-black/45">MEMBERS IN YOUR ROSTER</p></article>
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><Activity className="text-[#ee7640]"/><p className="display-font mt-5 text-3xl font-black">{members.reduce((sum, member) => sum + Number(member.active_workouts || 0), 0)}</p><p className="mt-1 text-xs text-black/45">ACTIVE WORKOUT ASSIGNMENTS</p></article>
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><CalendarCheck2 className="text-[#ee7640]"/><p className="display-font mt-5 text-3xl font-black">{members.reduce((sum, member) => sum + Number(member.completed_sessions || 0), 0)}</p><p className="mt-1 text-xs text-black/45">COMPLETED SESSIONS LOGGED</p></article>
        </div>
        {error && <p role="alert" className="mt-6 rounded-2xl bg-white p-5 text-sm text-black/60">The trainer roster is not available yet. Apply migration 202612130029 and try again.</p>}
        <section className="mt-9">
          <div className="flex items-end justify-between gap-3"><div><p className="section-label text-[#ee7640]">MEMBER PROGRESS</p><h2 className="display-font mt-2 text-3xl font-black tracking-[-.06em]">YOUR ROSTER</h2></div><Link href="/app/staff/workouts" className="text-xs font-bold text-[#ee7640]">CREATE A PROGRAMME →</Link></div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {members.map((member) => (
              <article key={member.member_id} className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)]">
                <div className="flex items-start justify-between gap-4"><div><h3 className="text-lg font-bold">{member.full_name}</h3><p className="mt-1 text-xs text-black/45">{member.email}</p></div><span className="rounded-full bg-[#f3f2ef] px-3 py-2 text-[10px] font-bold">YOUR MEMBER</span></div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#f7f6f3] p-4"><p className="display-font text-2xl font-black">{member.active_workouts}</p><p className="mt-1 text-[10px] font-bold text-black/45">ACTIVE PLANS</p></div>
                  <div className="rounded-xl bg-[#f7f6f3] p-4"><p className="display-font text-2xl font-black">{member.completed_sessions}</p><p className="mt-1 text-[10px] font-bold text-black/45">SESSIONS LOGGED</p></div>
                </div>
                <p className="mt-4 text-xs text-black/45">{member.last_session_at ? `Last workout logged ${new Date(member.last_session_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : "No completed workouts logged yet."}</p>
              </article>
            ))}
            {!error && !members.length && <div className="rounded-[24px] border border-black/[0.04] bg-white p-7 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:col-span-2"><h3 className="font-bold">Your roster is ready to grow.</h3><p className="mt-2 text-sm leading-6 text-black/50">Members appear here after you assign your first workout programme to them.</p><Link href="/app/staff/workouts" className="mt-4 inline-flex text-xs font-bold text-[#ee7640]">ASSIGN A WORKOUT →</Link></div>}
          </div>
        </section>
      </div>
    </main>
  );
}
