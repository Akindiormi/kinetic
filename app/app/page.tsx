import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { saveMemberProfileAction } from "./profile-actions";
import { ArrowUpRight, CalendarDays, CircleUserRound, LogOut, Target, UserRound, Dumbbell, Activity, MessageCircle, CreditCard, Bell, Salad, Trophy } from "lucide-react";

export default async function MemberHomePage({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const [{ data: profile }, { data: preferences }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    supabase.from("member_preferences").select("goals, preferred_activities, experience_level, available_time, equipment_preferences").eq("user_id", user.id).maybeSingle(),
    supabase.from("role_assignments").select("role").eq("user_id", user.id),
  ]);
  const roles = (roleRows ?? []).map((row) => row.role as string);
  if (roles.includes("platform_admin")) redirect("/app/admin");
  if (roles.includes("owner") || roles.includes("management")) redirect("/app/management");
  if (roles.some((role) => ["trainer", "reception", "staff"].includes(role))) redirect("/app/staff");
  if (roles.includes("member") && !preferences) redirect("/app/onboarding");

  const [{ data: nextBookings }, { data: activeMemberships }, { data: activeWorkouts }, { count: visitCount }, { count: unreadNotifications }] = await Promise.all([
    supabase.from("bookings").select("status,class_sessions!inner(starts_at,classes(title,locations(name,timezone)))").eq("user_id", user.id).in("status", ["requested", "confirmed"]).gte("class_sessions.starts_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(5),
    supabase.from("memberships").select("id,status,membership_plans(name),locations(name)").eq("user_id", user.id).eq("status", "active").limit(5),
    supabase.from("member_workout_assignments").select("id").eq("member_id", user.id).eq("status", "active"),
    supabase.from("check_ins").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("member_notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  const nextBooking = (nextBookings ?? []).sort((a, b) => {
    const aSession = Array.isArray(a.class_sessions) ? a.class_sessions[0] : a.class_sessions;
    const bSession = Array.isArray(b.class_sessions) ? b.class_sessions[0] : b.class_sessions;
    return new Date(aSession?.starts_at ?? 0).getTime() - new Date(bSession?.starts_at ?? 0).getTime();
  })[0];
  const nextSession = nextBooking ? (Array.isArray(nextBooking.class_sessions) ? nextBooking.class_sessions[0] : nextBooking.class_sessions) : null;
  const nextClass = nextSession ? (Array.isArray(nextSession.classes) ? nextSession.classes[0] : nextSession.classes) : null;
  const nextClassLocationValue = nextClass?.locations as unknown as { name: string; timezone: string } | { name: string; timezone: string }[] | null;
  const nextClassLocation = Array.isArray(nextClassLocationValue) ? nextClassLocationValue[0] : nextClassLocationValue;
  const activeMembership = activeMemberships?.[0];
  const membershipPlan = activeMembership ? (Array.isArray(activeMembership.membership_plans) ? activeMembership.membership_plans[0] : activeMembership.membership_plans) : null;
  const membershipLocationValue = activeMembership?.locations as unknown as { name: string } | { name: string }[] | null;
  const membershipLocation = Array.isArray(membershipLocationValue) ? membershipLocationValue[0] : membershipLocationValue;
  const displayName = profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "there";
  const params = await searchParams;
  const goals = Array.isArray(preferences?.goals) ? preferences.goals.join(", ") : "";
  const activities = Array.isArray(preferences?.preferred_activities) ? preferences.preferred_activities.join(", ") : "";
  const equipment = Array.isArray(preferences?.equipment_preferences) ? preferences.equipment_preferences.join(", ") : "";
  const time = preferences?.available_time && typeof preferences.available_time === "object" ? preferences.available_time as { days?: string[]; preferred_time?: string } : {};
  const days = Array.isArray(time.days) ? time.days.join(", ") : "";

  async function signOut() {
    "use server";
    const client = await createClient();
    await client.auth.signOut();
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-[#f4f3f0]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl">
        <div className="container-wide flex h-[72px] items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <nav className="hidden items-center gap-6 text-[11px] font-bold text-black/55 md:flex"><Link href="/app/classes" className="transition hover:text-[#ee7640]">CLASSES</Link><Link href="/app/workouts" className="transition hover:text-[#ee7640]">WORKOUTS</Link><Link href="/app/membership" className="transition hover:text-[#ee7640]">MEMBERSHIP</Link></nav><div className="flex items-center gap-4"><Link href="/app/notifications" className="relative flex items-center gap-2 text-xs font-bold"><Bell size={16}/> UPDATES{(unreadNotifications ?? 0) > 0 && <span className="rounded-full bg-[#ee7640] px-2 py-1 text-[9px] text-white">{unreadNotifications}</span>}</Link><form action={signOut}><button className="flex items-center gap-2 text-xs font-bold"><LogOut size={16}/> SIGN OUT</button></form></div>
        </div>
        <nav aria-label="Member menu" className="container-wide flex justify-between border-t border-black/10 text-xs font-bold md:hidden"><Link href="/app/classes">CLASSES</Link><Link href="/app/workouts">WORKOUTS</Link><Link href="/app/membership">MEMBERSHIP</Link></nav>
      </header>

      <div className="container-wide py-10 md:py-14">
        <section className="relative overflow-hidden rounded-[30px] bg-[#161616] p-7 text-white shadow-[0_24px_70px_rgba(22,22,22,.14)] md:p-11">
          <p className="section-label text-[#ee7640]">YOUR KINETIC SPACE</p>
          <div className="mt-4 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div><h1 className="display-font text-4xl font-black leading-[1.08] tracking-[-.08em] md:text-6xl">GOOD TO HAVE<br/>YOU HERE, {String(displayName).split(" ")[0].toUpperCase()}<span className="text-[#ee7640]">.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-white/55">Your training space starts with what matters to you. Set your preferences so your gym can shape a more useful experience around your routine.</p></div>
            <div className="min-w-0 rounded-[22px] border border-white/15 bg-white/[0.04] p-5 backdrop-blur-sm"><CircleUserRound className="text-[#ee7640]" size={24}/><p className="mt-4 text-xs text-white/45">SIGNED IN AS</p><p className="mt-1 max-w-[230px] break-all text-sm font-semibold">{user.email}</p></div>
          </div>
        </section>

        {params.profile === "saved" && <p role="status" className="mt-5 rounded-2xl bg-green-50 p-4 text-sm text-green-800">Your profile and training preferences have been saved.</p>}
        {params.profile === "error" && <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800">We could not save your profile. Please try again.</p>}
        {params.profile === "invalid" && <p role="alert" className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">Please enter your name and choose a valid experience level.</p>}

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><p className="section-label text-[#ee7640]">NEXT CLASS</p>{nextSession ? <><h2 className="mt-3 text-lg font-bold">{nextClass?.title ?? "Booked session"}</h2><p className="mt-1 text-xs text-black/50">{new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:nextClassLocation?.timezone || "UTC",timeZoneName:"short"}).format(new Date(nextSession.starts_at))}</p><p className="mt-2 text-[10px] font-bold text-[#ee7640]">{nextBooking?.status === "requested" ? "AWAITING APPROVAL" : "CONFIRMED"}</p></> : <><p className="mt-3 text-sm font-semibold">Nothing scheduled</p><Link href="/app/classes" className="mt-2 inline-flex text-xs font-bold text-[#ee7640]">FIND A CLASS</Link></>}</article>
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><p className="section-label text-[#ee7640]">MEMBERSHIP</p>{activeMembership ? <><h2 className="mt-3 text-lg font-bold">{membershipPlan?.name ?? "Active membership"}</h2><p className="mt-1 text-xs text-black/50">{membershipLocation?.name ?? "Your gym"}</p><p className="mt-2 text-[10px] font-bold text-green-700">ACTIVE</p></> : <><p className="mt-3 text-sm font-semibold">No active membership</p><Link href="/app/membership" className="mt-2 inline-flex text-xs font-bold text-[#ee7640]">VIEW MEMBERSHIP</Link></>}</article>
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><p className="section-label text-[#ee7640]">YOUR WORKOUTS</p><h2 className="mt-3 text-2xl font-black tabular-nums">{activeWorkouts?.length ?? 0}</h2><p className="mt-1 text-xs text-black/50">Active assigned plans</p><Link href="/app/workouts" className="mt-2 inline-flex text-xs font-bold text-[#ee7640]">OPEN WORKOUTS</Link></article>
          <article className="rounded-[22px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><p className="section-label text-[#ee7640]">RECORDED VISITS</p><h2 className="mt-3 text-2xl font-black tabular-nums">{visitCount ?? 0}</h2><p className="mt-1 text-xs text-black/50">Check-ins on your account</p><Link href="/app/attendance" className="mt-2 inline-flex text-xs font-bold text-[#ee7640]">VIEW ATTENDANCE</Link></article>
        </section>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]">
          <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_12px_38px_rgba(22,22,22,.045)] md:p-8">
            <div className="flex items-center gap-3"><UserRound className="text-[#ee7640]" size={22}/><div><p className="section-label text-[#ee7640]">MEMBER PROFILE</p><h2 className="display-font mt-1 text-2xl font-black tracking-[-.06em]">MAKE IT YOURS.</h2></div></div>
            <p className="mt-3 text-sm leading-6 text-black/50">These details help your gym understand your goals and preferences. You can update them any time they change.</p>
            <form action={saveMemberProfileAction} className="mt-7 grid gap-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold">FULL NAME<input name="full_name" required maxLength={120} defaultValue={profile?.full_name ?? displayName} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
                <label className="text-xs font-bold">PHONE (OPTIONAL)<input name="phone" type="tel" maxLength={30} defaultValue={profile?.phone ?? ""} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              </div>
              <label className="text-xs font-bold">YOUR FITNESS GOALS <span className="font-normal text-black/40">(SEPARATE WITH COMMAS)</span><input name="goals" defaultValue={goals} placeholder="Build strength, improve mobility, feel fitter" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              <label className="text-xs font-bold">ACTIVITIES YOU ENJOY<input name="preferred_activities" defaultValue={activities} placeholder="Strength training, cycling, yoga" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold">EXPERIENCE LEVEL<select name="experience_level" defaultValue={preferences?.experience_level ?? ""} className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"><option value="">Choose level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
                <label className="text-xs font-bold">PREFERRED TRAINING TIME<input name="available_time" defaultValue={time.preferred_time ?? ""} placeholder="Mornings, after work..." className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              </div>
              <label className="text-xs font-bold">DAYS THAT WORK FOR YOU<input name="available_days" defaultValue={days} placeholder="Monday, Wednesday, Saturday" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              <label className="text-xs font-bold">EQUIPMENT PREFERENCES<input name="equipment_preferences" defaultValue={equipment} placeholder="Free weights, resistance bands, machines" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm outline-none focus:border-[#ee7640]"/></label>
              <button className="orange-button pill inline-flex items-center justify-center gap-3 px-6 py-4 text-xs font-extrabold">SAVE MY PROFILE <ArrowUpRight size={16}/></button>
            </form>
          </section>

          <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <article className="rounded-[26px] bg-[#ee7640] p-7 text-white"><Target size={25}/><p className="section-label mt-7 text-white/70">YOUR DIRECTION</p><h2 className="display-font mt-3 text-3xl font-black leading-tight tracking-[-.06em]">PROGRESS THAT FITS YOUR LIFE.</h2><p className="mt-4 text-sm leading-6 text-white/80">Your goals are personal. KINETIC is designed to support steady progress without comparison or pressure.</p></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><CalendarDays className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Classes and sessions</h2><p className="mt-2 text-sm leading-6 text-black/50">Your class schedule and booking tools will appear here once the gym publishes its sessions and booking policies.</p><Link href="/app/classes" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">VIEW CLASS SCHEDULE <ArrowUpRight size={14}/></Link>
            <Link href="/app/bookings" className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE MY BOOKINGS <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Activity className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">My attendance</h2><p className="mt-2 text-sm leading-6 text-black/50">See the visits your gym has recorded against your account.</p><Link href="/app/attendance" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">VIEW ATTENDANCE HISTORY <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Dumbbell className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Training that travels</h2><p className="mt-2 text-sm leading-6 text-black/50">Your saved preferences can guide future gym and away-from-gym training recommendations.</p><Link href="/app/workouts" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">EXPLORE WORKOUTS <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Dumbbell className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Fitness Learning Hub</h2><p className="mt-2 text-sm leading-6 text-black/50">Watch exercise tutorials, learn safe technique and track the lessons you complete.</p><Link href="/app/learn" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">EXPLORE TUTORIALS <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Salad className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Nutrition and food diary</h2><p className="mt-2 text-sm leading-6 text-black/50">View meal guidance from your coach and track your daily food intake.</p><Link href="/app/nutrition" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">OPEN NUTRITION <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Trophy className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Community and challenges</h2><p className="mt-2 text-sm leading-6 text-black/50">Build consistency, join gym challenges and connect with other members.</p><Link href="/app/community" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">JOIN THE COMMUNITY <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><CreditCard className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">My membership</h2><p className="mt-2 text-sm leading-6 text-black/50">Review your membership records and explore plans offered by your gym.</p><Link href="/app/membership" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">VIEW MEMBERSHIP <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><MessageCircle className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Ask your trainer</h2><p className="mt-2 text-sm leading-6 text-black/50">Send a question and review replies from your gym team in one place.</p><Link href="/app/ask-trainer" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">OPEN TRAINER MESSAGES <ArrowUpRight size={14}/></Link></article>
            <article className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Bell className="text-[#ee7640]" size={23}/><h2 className="mt-5 font-bold">Notification preferences</h2><p className="mt-2 text-sm leading-6 text-black/50">Choose whether you want permitted gym updates by email or SMS.</p><Link href="/app/preferences/notifications" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE NOTIFICATIONS <ArrowUpRight size={14}/></Link></article>
          </aside>
        </div>
      </div>
    </main>
  );
}
