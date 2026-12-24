import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

type TrainerSession = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  classes: { title: string; locations: { name: string }[] }[] | null;
};

export default async function TrainerSchedulePage() {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["trainer"])) redirect("/app");

  const supabase = await createClient();
  const { data } = await supabase
    .from("class_sessions")
    .select("id,starts_at,ends_at,status,classes(title,locations(name))")
    .eq("coach_id", user.id)
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(100);
  const sessions = (data ?? []) as unknown as TrainerSession[];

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
          <p className="section-label text-[#ee7640]">YOUR ASSIGNED SESSIONS</p>
          <h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">TRAINER<br/>SCHEDULE<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/55">A focused view of upcoming classes assigned to you. This page does not expose member bookings or private member profiles.</p>
        </section>
        <div className="mt-8 space-y-3">
          {sessions.length ? sessions.map((session) => {
            const cls = session.classes?.[0];
            return (
              <article key={session.id} className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:flex md:items-center md:justify-between md:gap-6">
                <div>
                  <p className="section-label text-[#ee7640]">{cls?.locations?.[0]?.name ?? "GYM LOCATION"}</p>
                  <h2 className="mt-2 text-lg font-bold">{cls?.title ?? "Class session"}</h2>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-black/50">
                    <span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{new Date(session.starts_at).toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric",year:"numeric"})}</span>
                    <span className="inline-flex items-center gap-2"><Clock3 size={14}/>{new Date(session.starts_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})} – {new Date(session.ends_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}</span>
                  </div>
                </div>
                <span className="mt-4 inline-flex rounded-full bg-[#f3f2ef] px-4 py-2 text-xs font-bold md:mt-0">{session.status.toUpperCase()}</span>
              </article>
            );
          }) : (
            <div className="rounded-[24px] border border-black/[0.04] bg-white p-8 shadow-[0_8px_28px_rgba(22,22,22,.035)]">
              <h2 className="font-bold">No upcoming sessions assigned.</h2>
              <p className="mt-2 text-sm text-black/50">When management assigns you to a class, it will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
