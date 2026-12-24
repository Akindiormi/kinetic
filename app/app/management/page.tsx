import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { createLocationAction } from "./actions";
import {
  ArrowLeft, ArrowUpRight, Settings2, ShieldCheck, ChartNoAxesCombined, UserCheck, ShoppingBag,
  MapPin, Plus, Users, CalendarDays, CreditCard, ClipboardList, Activity,
} from "lucide-react";

type MetricProps = { label: string; value: number | null; detail: string; icon: React.ReactNode };

function MetricCard({ label, value, detail, icon }: MetricProps) {
  return (
    <article className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]">
      <div className="flex items-center justify-between"><span className="section-label text-black/45">{label}</span><span className="text-[#ee7640]">{icon}</span></div>
      <p className="display-font mt-7 text-4xl font-black tracking-[-.07em]">{value === null ? "—" : value.toLocaleString("en-US")}</p>
      <p className="mt-2 text-xs leading-5 text-black/45">{detail}</p>
    </article>
  );
}

export default async function ManagementHomePage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["management", "owner"])) redirect("/app/staff");

  const supabase = await createClient();
  const [
    locationsResult, membersResult, membershipsResult, checkInsResult,
    classesResult, sessionsResult, tasksResult,
  ] = await Promise.all([
    supabase.from("locations").select("id, name, timezone, phone, is_active").order("created_at", { ascending: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("memberships").select("id", { count: "exact", head: true }),
    supabase.from("check_ins").select("id", { count: "exact", head: true }),
    supabase.from("classes").select("id", { count: "exact", head: true }),
    supabase.from("class_sessions").select("id", { count: "exact", head: true }),
    supabase.from("staff_tasks").select("id", { count: "exact", head: true }),
  ]);
  const locations = locationsResult.data ?? [];
  const params = await searchParams;
  const metricsAvailable = !membersResult.error && !membershipsResult.error && !checkInsResult.error && !classesResult.error && !sessionsResult.error && !tasksResult.error;

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl">
        <div className="container-wide flex h-[72px] items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <div className="flex items-center gap-4"><span className="hidden text-xs text-black/45 sm:inline">{user.email}</span><span className="section-label rounded-full bg-[#161616] px-4 py-2 text-white">{roles.includes("owner") ? "OWNER WORKSPACE" : "MANAGEMENT WORKSPACE"}</span></div>
        </div>
      </header>

      <div className="container-wide py-8 md:py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
          <span className="section-label text-black/35">KINETIC / MANAGEMENT</span>
        </div>

        <section className="relative mt-8 overflow-hidden rounded-[30px] bg-[#161616] p-7 text-white shadow-[0_24px_70px_rgba(22,22,22,.14)] md:p-11">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
            <div><p className="section-label text-[#ee7640]">YOUR GYM. YOUR OPERATIONS.</p><h1 className="display-font mt-4 max-w-3xl text-4xl font-black leading-[1.08] tracking-[-.08em] md:text-6xl">RUN THE<br/>BIG PICTURE<span className="text-[#ee7640]">.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-white/55">A clear view of your locations and the activity recorded in KINETIC. Your workspace grows as you configure the gym and bring your team on board.</p></div>
            <div className="rounded-[22px] border border-white/15 bg-white/[0.04] p-5 backdrop-blur-sm md:min-w-52"><Activity className="text-[#ee7640]" size={22}/><p className="mt-5 text-xs font-bold uppercase tracking-wider text-white/45">Workspace status</p><p className="mt-2 text-lg font-bold">{locations.length > 0 ? "Location connected" : "Setup required"}</p><p className="mt-1 text-xs text-white/45">{locations.length} location{locations.length === 1 ? "" : "s"} configured</p></div>
          </div>
        </section>

        {params.setup === "created" && <p role="status" className="mt-6 rounded-2xl bg-green-50 p-4 text-sm text-green-800">Your gym location has been created and your owner access is linked to it.</p>}
        {params.setup === "error" && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">We could not create that location. Check the timezone and confirm the owner-location migration is applied in Supabase.</p>}
        {params.setup === "missing-name" && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">Enter a gym location name to continue.</p>}

        <section className="mt-9">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="section-label text-[#ee7640]">LIVE OVERVIEW</p><h2 className="display-font mt-2 text-2xl font-black tracking-[-.06em] md:text-3xl">YOUR GYM AT A GLANCE</h2></div><span className="text-xs text-black/40">Counts reflect records currently available to your account</span></div>
          {!metricsAvailable && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">Some metrics could not be loaded. Check database permissions and migrations before relying on these figures.</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard label="Member profiles" value={membersResult.error ? null : membersResult.count ?? 0} detail="Registered profiles visible to this account" icon={<Users size={20}/>}/>
            <MetricCard label="Membership records" value={membershipsResult.error ? null : membershipsResult.count ?? 0} detail="All membership statuses" icon={<CreditCard size={20}/>}/>
            <MetricCard label="Check-ins" value={checkInsResult.error ? null : checkInsResult.count ?? 0} detail="Attendance records" icon={<Activity size={20}/>}/>
            <MetricCard label="Class types" value={classesResult.error ? null : classesResult.count ?? 0} detail="Configured classes" icon={<ClipboardList size={20}/>}/>
            <MetricCard label="Scheduled sessions" value={sessionsResult.error ? null : sessionsResult.count ?? 0} detail="Sessions recorded in the schedule" icon={<CalendarDays size={20}/>}/>
            <MetricCard label="Staff tasks" value={tasksResult.error ? null : tasksResult.count ?? 0} detail="Operational tasks recorded" icon={<ChartNoAxesCombined size={20}/>}/>
          </div>
        </section>

        <section className="mt-12">
          <div className="flex items-end justify-between gap-4"><div><p className="section-label text-[#ee7640]">LOCATIONS</p><h2 className="display-font mt-2 text-2xl font-black tracking-[-.06em]">YOUR GYM LOCATIONS</h2></div><span className="rounded-full bg-[#161616] px-4 py-2 text-xs font-bold text-white">{locations.length} TOTAL</span></div>
          {locations.length > 0 ? <div className="mt-5 grid gap-4 md:grid-cols-2">{locations.map((location) => <article key={location.id} className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><div className="flex items-center justify-between"><MapPin className="text-[#ee7640]" size={22}/><span className={location.is_active ? "text-xs font-bold text-green-700" : "text-xs font-bold text-black/40"}>{location.is_active ? "ACTIVE" : "INACTIVE"}</span></div><h3 className="mt-5 text-lg font-bold">{location.name}</h3><p className="mt-2 text-sm text-black/50">{location.timezone}</p>{location.phone && <p className="mt-1 text-sm text-black/50">{location.phone}</p>}</article>)}</div> : <div className="mt-5 grid gap-6 rounded-[26px] border border-black/10 bg-white p-6 md:grid-cols-[.8fr_1.2fr] md:p-9"><div><MapPin className="text-[#ee7640]" size={27}/><h3 className="display-font mt-5 text-2xl font-black tracking-[-.06em]">SET UP YOUR FIRST LOCATION.</h3><p className="mt-3 text-sm leading-6 text-black/55">Add the gym&apos;s real operating details. The location timezone controls how schedules and attendance times are displayed.</p></div><form action={createLocationAction} className="grid gap-4"><label className="text-xs font-bold">GYM / LOCATION NAME<input name="name" required maxLength={120} placeholder="Enter the gym's name" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]"/></label><label className="text-xs font-bold">TIMEZONE<select name="timezone" defaultValue="America/New_York" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]"><option value="America/New_York">Eastern Time — New York</option><option value="America/Chicago">Central Time — Chicago</option><option value="America/Denver">Mountain Time — Denver</option><option value="America/Los_Angeles">Pacific Time — Los Angeles</option><option value="America/Phoenix">Arizona — Phoenix</option><option value="America/Anchorage">Alaska — Anchorage</option><option value="Pacific/Honolulu">Hawaii — Honolulu</option></select></label><label className="text-xs font-bold">PHONE (OPTIONAL)<input name="phone" type="tel" maxLength={30} placeholder="Gym contact number" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]"/></label><button className="orange-button pill mt-1 inline-flex items-center justify-center gap-2 px-6 py-4 text-sm font-bold"><Plus size={17}/> CREATE LOCATION</button></form></div>}
        </section>

        <section className="mt-12">
          <div><p className="section-label text-[#ee7640]">CONTROL CENTRE</p><h2 className="display-font mt-2 text-2xl font-black tracking-[-.06em]">MANAGE YOUR OPERATIONS</h2></div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <Link href="/app/management/learning" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><div className="text-[#ee7640]"><Activity/></div><h3 className="mt-5 font-bold">AI Fitness Learning Hub</h3><p className="mt-2 text-sm leading-6 text-black/50">Build exercise tutorials, queue AI video briefs and review lessons before members see them.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">OPEN LEARNING STUDIO <ArrowUpRight size={14}/></span></Link>
            <Link href="/app/management/reports" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><ChartNoAxesCombined className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Operational reports</h3><p className="mt-2 text-sm leading-6 text-black/50">Review attendance, class activity, membership enquiries and staff task progress.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">VIEW REPORTS <ArrowUpRight size={14}/></span></Link>
            <article className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><CalendarDays className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Classes and sessions</h3><p className="mt-2 text-sm leading-6 text-black/50">Create class types, set capacity and publish upcoming sessions for members.</p><Link href="/app/management/classes" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">OPEN SCHEDULER <ArrowUpRight size={14}/></Link></article>
            <Link href="/app/management/check-in" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><UserCheck className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Check-in and attendance</h3><p className="mt-2 text-sm leading-6 text-black/50">Choose the front-desk attendance methods available at each location.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">CONFIGURE CHECK-IN <ArrowUpRight size={14}/></span></Link><Link href="/app/management/shop" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><ShoppingBag className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Pro Shop catalogue</h3><p className="mt-2 text-sm leading-6 text-black/50">Add products, set catalogue prices and publish listings for each gym location.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE PRO SHOP <ArrowUpRight size={14}/></span></Link><Link href="/app/management/members" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Users className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Member directory</h3><p className="mt-2 text-sm leading-6 text-black/50">Search members by location, review contact details and see their current membership status.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">VIEW MEMBERS <ArrowUpRight size={14}/></span></Link><Link href="/app/management/memberships" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><CreditCard className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Membership plans</h3><p className="mt-2 text-sm leading-6 text-black/50">Create and manage the membership catalogue offered at each location.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE PLANS <ArrowUpRight size={14}/></span></Link><Link href="/app/management/team" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><ShieldCheck className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Team and permissions</h3><p className="mt-2 text-sm leading-6 text-black/50">Assign location roles to registered members of your team and remove access when needed.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE TEAM <ArrowUpRight size={14}/></span></Link>
            <Link href="/app/management/testimonials" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><ClipboardList className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Public testimonials</h3><p className="mt-2 text-sm leading-6 text-black/50">Add approved member quotes and choose which testimonials appear on the homepage.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">MANAGE TESTIMONIALS <ArrowUpRight size={14}/></span></Link><Link href="/app/management/public-profile" className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Settings2 className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Public gym profile</h3><p className="mt-2 text-sm leading-6 text-black/50">Edit the business name, public description and visitor contact details.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#ee7640]">EDIT PUBLIC PROFILE <ArrowUpRight size={14}/></span></Link><article className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,22,22,.07)]"><Settings2 className="text-[#ee7640]"/><h3 className="mt-5 font-bold">Gym policies and settings</h3><p className="mt-2 text-sm leading-6 text-black/50">Policy settings are designed to be owner-configurable; the full settings interface is still to come.</p><span className="mt-5 inline-block text-xs font-bold text-black/35">IN DEVELOPMENT</span></article>
          </div>
        </section>
        <footer className="mt-10 flex flex-wrap justify-between gap-3 border-t border-black/10 pt-6 text-xs text-black/40"><span>Signed in as {user.email}</span><span>Access: {roles.join(", ")}</span></footer>
      </div>
    </main>
  );
}
