import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Activity, CalendarDays, CreditCard, Dumbbell, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { updateMemberContactAction } from "../actions";

type RouteParams = Promise<{ memberId: string }>;
type SearchParams = Promise<{ location?: string; result?: string }>;

export default async function MemberProfilePage({ params, searchParams }: { params: RouteParams; searchParams: SearchParams }) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");

  const { memberId } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(memberId)) notFound();

  const supabase = await createClient();
  const { data: locations } = await supabase.from("locations").select("id,name").eq("is_active", true).order("name");
  const location = locations?.find((item) => item.id === query.location) ?? locations?.[0];
  if (!location) notFound();

  const [{ data: memberRole }, { data: member }] = await Promise.all([
    supabase.from("role_assignments").select("id").eq("user_id", memberId).eq("location_id", location.id).eq("role", "member").maybeSingle(),
    supabase.from("profiles").select("id,full_name,phone,avatar_url,created_at").eq("id", memberId).maybeSingle(),
  ]);
  if (!memberRole || !member) notFound();

  const [membershipsResult, attendanceResult, workoutsResult] = await Promise.all([
    supabase.from("memberships").select("id,status,starts_at,ends_at,renewal_at,created_at,membership_plans(name,billing_interval,price_cents,currency)").eq("user_id", memberId).eq("location_id", location.id).order("created_at", { ascending: false }),
    supabase.from("check_ins").select("id,method,checked_in_at").eq("user_id", memberId).eq("location_id", location.id).order("checked_in_at", { ascending: false }).limit(20),
    supabase.from("member_workout_assignments").select("id,status,starts_on,workout_plans!inner(title,difficulty,duration_minutes,location_id)").eq("member_id", memberId).eq("workout_plans.location_id", location.id).order("created_at", { ascending: false }).limit(10),
  ]);

  const money = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  const statusClass = (status: string) => status === "active" ? "bg-green-50 text-green-700" : status === "past_due" || status === "pending" ? "bg-amber-50 text-amber-700" : "bg-black/5 text-black/55";
  const memberships = membershipsResult.data ?? [];
  const attendance = attendanceResult.data ?? [];
  const workouts = workoutsResult.data ?? [];

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER PROFILE</span></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href={`/app/management/members?location=${location.id}`} className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER DIRECTORY</Link>
        <section className="mt-7 rounded-[28px] bg-[#161616] p-7 text-white md:p-9">
          <div className="flex items-center gap-4"><span className="grid size-14 place-items-center rounded-full bg-white/10 text-[#ee7640]"><UserRound size={25}/></span><div><p className="section-label text-[#ee7640]">MEMBER PROFILE</p><h1 className="display-font mt-1 text-3xl font-black tracking-[-.06em] md:text-4xl">{member.full_name || "Unnamed member"}</h1></div></div>
          <div className="mt-6 grid gap-3 text-sm text-white/60 sm:grid-cols-2"><p>{member.phone || "No phone number recorded"}</p><p>{location.name}</p><p>Member since {new Date(member.created_at).toLocaleDateString("en-US")}</p></div>
        </section>

        {query.result === "saved" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Member contact details updated and audit log recorded.</p>}
        {query.result === "invalid" && <p role="alert" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">Please check the name and phone number and try again.</p>}
        {query.result === "error" && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">The update could not be saved. Confirm your access and try again.</p>}

        <section className="mt-8 rounded-[24px] bg-white p-6 md:p-8">
          <div className="flex items-center gap-3"><UserRound className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">MEMBER DETAILS</p><h2 className="display-font text-2xl font-black">CONTACT INFORMATION</h2></div></div>
          <form action={updateMemberContactAction} className="mt-6 grid gap-4 md:grid-cols-2">
            <input type="hidden" name="member_id" value={memberId}/>
            <input type="hidden" name="location_id" value={location.id}/>
            <label className="text-xs font-bold">FULL NAME
              <input name="full_name" required minLength={2} maxLength={120} defaultValue={member.full_name ?? ""} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm font-normal outline-none focus:border-[#ee7640]"/>
            </label>
            <label className="text-xs font-bold">PHONE NUMBER
              <input name="phone" type="tel" maxLength={40} defaultValue={member.phone ?? ""} placeholder="Add a contact number" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm font-normal outline-none focus:border-[#ee7640]"/>
            </label>
            <div className="md:col-span-2"><button type="submit" className="orange-button pill px-6 py-3 text-xs font-bold">SAVE CONTACT DETAILS</button></div>
          </form>
          <p className="mt-4 text-xs text-black/40">Only the member’s name and phone number can be changed here. Every successful update is recorded against this gym location.</p>
        </section>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <article className="rounded-[22px] bg-white p-5"><CreditCard className="text-[#ee7640]"/><p className="section-label mt-4 text-black/40">MEMBERSHIP RECORDS</p><p className="display-font mt-1 text-3xl font-black">{memberships.length}</p><p className="mt-1 text-xs text-black/45">At this location</p></article>
          <article className="rounded-[22px] bg-white p-5"><Activity className="text-[#ee7640]"/><p className="section-label mt-4 text-black/40">RECENT CHECK-INS</p><p className="display-font mt-1 text-3xl font-black">{attendance.length}</p><p className="mt-1 text-xs text-black/45">Latest 20 attendance records</p></article>
          <article className="rounded-[22px] bg-white p-5"><Dumbbell className="text-[#ee7640]"/><p className="section-label mt-4 text-black/40">WORKOUT ASSIGNMENTS</p><p className="display-font mt-1 text-3xl font-black">{workouts.length}</p><p className="mt-1 text-xs text-black/45">Latest 10 assigned plans</p></article>
        </div>

        <section className="mt-8 rounded-[24px] bg-white p-6 md:p-8">
          <div className="flex items-center gap-3"><CreditCard className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">PAYMENT & ACCESS HISTORY</p><h2 className="display-font text-2xl font-black">MEMBERSHIPS</h2></div></div>
          <div className="mt-5 divide-y divide-black/5">{memberships.map((item) => { const plan = Array.isArray(item.membership_plans) ? item.membership_plans[0] : item.membership_plans; return <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-bold">{plan?.name ?? "Membership plan"}</p><p className="mt-1 text-xs text-black/45">{plan ? money(plan.price_cents, plan.currency) + " · " + plan.billing_interval.replace("_", " ") : "Plan details unavailable"}</p><p className="mt-1 text-xs text-black/45">Started {item.starts_at ? new Date(item.starts_at).toLocaleDateString("en-US") : "Not set"}{item.ends_at ? " · Ends " + new Date(item.ends_at).toLocaleDateString("en-US") : ""}</p></div><span className={`rounded-full px-3 py-2 text-[10px] font-bold uppercase ${statusClass(item.status)}`}>{item.status.replaceAll("_", " ")}</span></article>; })}{!memberships.length && <p className="py-5 text-sm text-black/45">No membership records found for this location.</p>}</div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section className="rounded-[24px] bg-white p-6 md:p-8"><div className="flex items-center gap-3"><CalendarDays className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">ATTENDANCE</p><h2 className="display-font text-2xl font-black">RECENT CHECK-INS</h2></div></div><div className="mt-5 divide-y divide-black/5">{attendance.map((item) => <div key={item.id} className="flex justify-between gap-3 py-3 text-sm"><span>{new Date(item.checked_in_at).toLocaleString("en-US")}</span><span className="text-xs text-black/45">{item.method.replaceAll("_", " ")}</span></div>)}{!attendance.length && <p className="py-5 text-sm text-black/45">No attendance records found.</p>}</div></section>
          <section className="rounded-[24px] bg-white p-6 md:p-8"><div className="flex items-center gap-3"><Dumbbell className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">TRAINING</p><h2 className="display-font text-2xl font-black">ASSIGNED WORKOUTS</h2></div></div><div className="mt-5 divide-y divide-black/5">{workouts.map((item) => { const plan = Array.isArray(item.workout_plans) ? item.workout_plans[0] : item.workout_plans; return <div key={item.id} className="py-3"><p className="font-bold">{plan?.title ?? "Workout plan"}</p><p className="mt-1 text-xs text-black/45">{plan ? plan.difficulty + " · " + plan.duration_minutes + " minutes" : ""} · {item.status.replaceAll("_", " ")}</p></div>; })}{!workouts.length && <p className="py-5 text-sm text-black/45">No workout assignments found.</p>}</div></section>
        </div>
        <p className="mt-6 text-xs text-black/40">Membership status and attendance remain read-only here. Contact edits are limited to the fields above and are audited.</p>
      </div>
    </main>
  );
}
