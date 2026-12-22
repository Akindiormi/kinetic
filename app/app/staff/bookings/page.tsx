import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { decideBookingAction } from "./actions";

type WaitlistRow = {
  id: string; user_id: string; status: string; position: number; offer_expires_at: string | null;
  class_sessions: { starts_at: string; ends_at: string; classes: { title: string; locations: { name: string } | null } | null } | null;
};

type BookingRow = {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  class_sessions: {
    starts_at: string;
    ends_at: string;
    classes: { title: string; location_id: string; locations: { name: string } | null } | null;
  } | null;
};

export default async function StaffBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management", "reception"])) redirect("/app");
  const supabase = await createClient();
  await supabase.rpc("refresh_waitlist_offers");
  const [{ data }, { data: waitlistData }, params] = await Promise.all([
    supabase.from("bookings")
      .select("id,user_id,status,created_at,class_sessions!inner(starts_at,ends_at,classes(title,location_id,locations(name)))")
      .in("status", ["requested", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("waitlist_entries").select("id,user_id,status,position,offer_expires_at,class_sessions!inner(starts_at,ends_at,classes(title,locations(name)))").in("status", ["waiting","offered"]).order("position").limit(100),
    searchParams,
  ]);
  const bookings = (data ?? []) as unknown as BookingRow[];
  const waitlist = (waitlistData ?? []) as unknown as WaitlistRow[];
  const messages: Record<string, string> = {
    updated: "Booking status updated.",
    invalid: "That booking action is invalid.",
    error: "We could not update that booking. It may have changed or your role may not have access.",
  };
  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">STAFF WORKSPACE</span></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF HOME</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">MEMBER SERVICE</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">CLASS BOOKINGS<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Review booking requests and confirm or reject them according to your gym’s booking policy.</p></section>
        {params.result && messages[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{messages[params.result]}</p>}
        <section className="mt-10">
          <div className="mb-4"><p className="section-label text-[#ee7640]">QUEUE MANAGEMENT</p><h2 className="display-font text-2xl font-black">WAITLIST</h2><p className="mt-2 text-sm text-black/50">See who is waiting and which members currently have a time-limited offer.</p></div>
          <div className="space-y-3">
            {waitlist.length ? waitlist.map((entry) => <article key={entry.id} className="rounded-[20px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:flex md:items-center md:justify-between md:gap-4">
              <div><p className="section-label text-[#ee7640]">{entry.class_sessions?.classes?.locations?.name ?? "GYM LOCATION"}</p><h3 className="mt-1 font-bold">{entry.class_sessions?.classes?.title ?? "Class session"}</h3><p className="mt-1 text-xs text-black/45">Member reference: {entry.user_id.slice(0,8)} · {entry.class_sessions ? new Date(entry.class_sessions.starts_at).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}) : "Date unavailable"}</p></div>
              <div className="mt-3 text-xs font-bold md:mt-0">{entry.status === "offered" ? `OFFERED · EXPIRES ${entry.offer_expires_at ? new Date(entry.offer_expires_at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}) : "UNKNOWN"}` : `WAITING · POSITION ${entry.position}`}</div>
            </article>) : <p className="rounded-[20px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] text-sm text-black/50">There are no active waitlist entries.</p>}
          </div>
        </section>
        <div className="mt-8 space-y-3">
          {bookings.length ? bookings.map((booking) => {
            const session = booking.class_sessions;
            return <article key={booking.id} className="rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:flex md:items-center md:justify-between md:gap-6">
              <div><p className="section-label text-[#ee7640]">{session?.classes?.locations?.name ?? "GYM LOCATION"}</p><h2 className="mt-2 text-lg font-bold">{session?.classes?.title ?? "Class session"}</h2><div className="mt-2 flex flex-wrap gap-4 text-xs text-black/50"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{session ? new Date(session.starts_at).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}) : "Date unavailable"}</span><span className="inline-flex items-center gap-2"><Clock3 size={14}/>{session ? new Date(session.starts_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}) : ""}</span></div><p className="mt-2 text-[11px] text-black/35">Member reference: {booking.user_id.slice(0, 8)}</p></div>
              <div className="mt-5 flex flex-wrap items-center gap-3 md:mt-0"><span className="rounded-full bg-[#f3f2ef] px-4 py-2 text-xs font-bold">{booking.status.toUpperCase()}</span>{booking.status === "requested" && <><form action={decideBookingAction}><input type="hidden" name="booking_id" value={booking.id}/><input type="hidden" name="decision" value="confirm"/><button className="rounded-full bg-[#ee7640] px-4 py-2 text-xs font-bold text-white">CONFIRM</button></form><form action={decideBookingAction}><input type="hidden" name="booking_id" value={booking.id}/><input type="hidden" name="decision" value="reject"/><button className="rounded-full border border-black/15 px-4 py-2 text-xs font-bold">REJECT</button></form></>}</div>
            </article>;
          }) : <div className="rounded-[24px] border border-black/[0.04] bg-white p-8 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><h2 className="font-bold">No active bookings.</h2><p className="mt-2 text-sm text-black/50">New booking requests and confirmed places will appear here.</p></div>}
        </div>
      </div>
    </main>
  );
}
