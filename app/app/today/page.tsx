import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Booking = { id: string; class_sessions: { starts_at: string; classes: { title: string; locations: { name: string; timezone: string } | null } | null } | null };
const week = (d: Date) => Math.floor((d.getTime() / 864e5 + 3) / 7); // weeks start on Monday (UTC)

export default async function TodayPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [bookings, visits, assigned, sessions] = await Promise.all([
    supabase.from("bookings").select("id,class_sessions(starts_at,classes(title,locations(name,timezone)))").eq("user_id", user.id).eq("status", "confirmed").limit(100),
    supabase.from("check_ins").select("checked_in_at").eq("user_id", user.id).order("checked_in_at", { ascending: false }).limit(500),
    supabase.from("member_workout_assignments").select("id,workout_plans(title,duration_minutes)").eq("member_id", user.id).eq("status", "active"),
    supabase.from("member_workout_sessions").select("assignment_id,completed_at").eq("member_id", user.id).order("completed_at", { ascending: false }).limit(200),
  ]);

  const now = new Date();
  const next = ((bookings.data ?? []) as unknown as Booking[])
    .filter((b) => b.class_sessions && new Date(b.class_sessions.starts_at) > now)
    .sort((a, b) => Date.parse(a.class_sessions!.starts_at) - Date.parse(b.class_sessions!.starts_at))[0]?.class_sessions;

  const workout = (assigned.data ?? []).flatMap((a) => {
    const plan = [a.workout_plans].flat()[0];
    if (!plan) return [];
    return [{ title: plan.title, minutes: plan.duration_minutes, last: sessions.data?.find((s) => s.assignment_id === a.id)?.completed_at ?? "" }];
  }).sort((a, b) => a.last.localeCompare(b.last))[0];

  // Streak: weeks in a row with at least one visit. This week does not break it until it ends.
  const weeks = new Set((visits.data ?? []).map((v) => week(new Date(v.checked_in_at))));
  const thisWeek = week(now);
  let streak = 0;
  for (let w = weeks.has(thisWeek) ? thisWeek : thisWeek - 1; weeks.has(w); w--) streak++;
  const thisWeekVisits = (visits.data ?? []).filter((v) => week(new Date(v.checked_in_at)) === thisWeek).length;

  // In-app reminders, worked out each time the screen opens.
  const reminders: { text: string; href: string }[] = [];
  const hoursToClass = next ? (Date.parse(next.starts_at) - now.getTime()) / 36e5 : Infinity;
  if (hoursToClass <= 24) {
    const mins = Math.max(1, Math.round(hoursToClass * 60));
    reminders.push({ text: `${next?.classes?.title ?? "Your class"} starts in ${mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h`}.`, href: "/app/bookings" });
  }
  const lastVisit = visits.data?.[0]?.checked_in_at;
  const daysAway = lastVisit ? Math.floor((now.getTime() - Date.parse(lastVisit)) / 864e5) : 0;
  if (daysAway >= 7) reminders.push({ text: `It has been ${daysAway} days since your last visit. A short session counts.`, href: "/app/classes" });

  const card = "mt-4 block rounded-[24px] p-6";
  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/" className="display-font text-xl">KINETIC<span className="text-[#ee7640]">.</span></Link>
        <h1 className="mt-8 text-4xl tracking-tight">Your <strong>today.</strong></h1>

        {reminders.map((r) => (
          <Link key={r.text} href={r.href} role="status" className="mt-4 block rounded-[24px] border-2 border-[#ee7640] bg-white p-4 text-sm font-bold">{r.text}</Link>
        ))}

        <section className={`${card} bg-[#161616] text-white`}>
          <p className="text-xs font-bold text-[#ee7640]">STREAK</p>
          <p className="mt-2"><span className="display-font text-6xl">{visits.error ? "—" : streak}</span> <span>week{streak === 1 ? "" : "s"}</span></p>
          <p className="mt-2 text-sm text-white/70">{thisWeekVisits} visit{thisWeekVisits === 1 ? "" : "s"} this week</p>
        </section>

        <Link href="/app/bookings" className={`${card} bg-white`}>
          <p className="text-xs font-bold">NEXT CLASS</p>
          <p className="display-font mt-2 text-xl">{bookings.error ? "Could not load" : next?.classes?.title ?? "Nothing booked"}</p>
          <p className="mt-2 text-sm text-black/60">{next ? new Date(next.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: next.classes?.locations?.timezone ?? "UTC", timeZoneName: "short" }) : "Your booked classes show here."}</p>
        </Link>

        <Link href="/app/workouts" className={`${card} bg-[#ee7640]`}>
          <p className="text-xs font-bold">WORKOUT</p>
          <p className="display-font mt-2 text-xl">{assigned.error ? "Could not load" : workout?.title ?? "No plan yet"}</p>
          <p className="mt-2 text-sm">{workout ? `${workout.minutes} min · Tap to start` : "Your coach can assign one."}</p>
        </Link>
      </div>
    </main>
  );
}
