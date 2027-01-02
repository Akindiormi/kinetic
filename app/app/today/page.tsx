import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Booking = { id: string; class_sessions: { starts_at: string; classes: { title: string; locations: { name: string; timezone: string } | null } | null } | null };
const week = (d: Date) => Math.floor((d.getTime() / 864e5 + 3) / 7); // weeks start on Monday (UTC)

// Ranks reward training days logged, not how heavy, so nobody is pushed to overload.
const ranks = [["Starter", 0], ["Builder", 8], ["Strong", 24], ["Powerful", 60], ["Elite", 120]] as const;

export default async function TodayPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Read every page, so long-time members keep their full history.
  async function allSets() {
    const rows: { performed_on: string; exercise_id: string; weight_kg: number }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("workout_set_logs").select("performed_on,exercise_id,weight_kg").eq("member_id", user!.id).order("performed_on", { ascending: false }).order("id").range(from, from + 999);
      if (error) return { data: rows, error };
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) return { data: rows, error: null };
    }
  }

  const [bookings, visits, assigned, sessions, profile, setLogs] = await Promise.all([
    supabase.from("bookings").select("id,class_sessions(starts_at,classes(title,locations(name,timezone)))").eq("user_id", user.id).in("status", ["confirmed", "attended"]).limit(100),
    supabase.from("check_ins").select("checked_in_at").eq("user_id", user.id).order("checked_in_at", { ascending: false }).limit(500),
    supabase.from("member_workout_assignments").select("id,workout_plans(title,duration_minutes)").eq("member_id", user.id).eq("status", "active"),
    supabase.from("member_workout_sessions").select("assignment_id,completed_at").eq("member_id", user.id).order("completed_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
    allSets(),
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

  // First 30 days: ticks itself from what the member has actually done.
  const day = profile.data ? Math.floor((now.getTime() - Date.parse(profile.data.created_at)) / 864e5) + 1 : 99;
  const visitCount = visits.data?.length ?? 0;
  const steps = [
    { text: "Check in for the first time", done: visitCount >= 1, href: "/app/attendance" },
    { text: "Log your first workout", done: Boolean(sessions.data?.length || setLogs.data?.length), href: "/app/workouts" },
    { text: "Book your first class", done: Boolean(bookings.data?.length), href: "/app/classes" },
    { text: "Visit 4 times", done: visitCount >= 4, href: "/app/attendance" },
    { text: "Visit 8 times", done: visitCount >= 8, href: "/app/attendance" },
  ];
  const doneCount = steps.filter((x) => x.done).length;

  const sets = [...(setLogs.data ?? [])].reverse();
  const trainingDays = new Set(sets.map((x) => x.performed_on)).size;
  const level = ranks.filter(([, need]) => trainingDays >= need).length - 1;
  const upcoming = ranks[level + 1];
  // A lift has improved when its best is above the best from its first day.
  const lifts = new Map<string, { day: string; start: number; best: number }>();
  for (const x of sets) {
    const lift = lifts.get(x.exercise_id);
    const w = Number(x.weight_kg);
    if (!lift) lifts.set(x.exercise_id, { day: x.performed_on, start: w, best: w });
    else { lift.best = Math.max(lift.best, w); if (x.performed_on === lift.day) lift.start = Math.max(lift.start, w); }
  }
  const improved = [...lifts.values()].filter((l) => l.best > l.start).length;

  const card = "mt-4 block rounded-[24px] p-6";
  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/" className="display-font text-xl">KINETIC<span className="text-[#ee7640]">.</span></Link>
        <h1 className="mt-8 text-4xl tracking-tight">Your <strong>today.</strong></h1>

        {reminders.map((r) => (
          <Link key={r.text} href={r.href} role="status" className="mt-4 block rounded-[24px] border-2 border-[#ee7640] bg-white p-4 text-sm font-bold">{r.text}</Link>
        ))}

        {day <= 30 && doneCount < steps.length && (
          <section className={`${card} bg-white`}>
            <p className="text-xs font-bold">YOUR FIRST 30 DAYS · DAY {day}</p>
            <p className="display-font mt-2 text-xl">{doneCount} of {steps.length} done</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-[#ee7640]" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
            <ul className="mt-3">
              {steps.map((x) => (
                <li key={x.text}><Link href={x.href} className={`flex min-h-11 items-center gap-3 text-sm font-bold ${x.done ? "text-black/60 line-through" : ""}`}><span aria-hidden className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#161616] ${x.done ? "bg-[#161616] text-white" : ""}`}>{x.done ? "✓" : ""}</span>{x.text}<span className="sr-only">{x.done ? "(done)" : "(to do)"}</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        <section className={`${card} bg-[#161616] text-white`}>
          <p className="text-xs font-bold text-[#ee7640]">STREAK</p>
          <p className="mt-2"><span className="display-font text-6xl">{visits.error ? "—" : streak}</span> <span>week{streak === 1 ? "" : "s"}</span></p>
          <p className="mt-2 text-sm text-white/70">{thisWeekVisits} visit{thisWeekVisits === 1 ? "" : "s"} this week</p>
        </section>

        <section className={`${card} bg-white`}>
          <p className="text-xs font-bold">STRENGTH RANK</p>
          <p className="display-font mt-2 text-2xl">{setLogs.error ? "—" : ranks[level][0]}</p>
          <p className="mt-1 text-sm text-black/60">{trainingDays} training day{trainingDays === 1 ? "" : "s"} · {improved} lift{improved === 1 ? "" : "s"} improved</p>
          {upcoming && <><div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-[#ee7640]" style={{ width: `${((trainingDays - ranks[level][1]) / (upcoming[1] - ranks[level][1])) * 100}%` }} /></div><p className="mt-2 text-xs font-bold">{upcoming[1] - trainingDays} more to {upcoming[0]}</p></>}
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
