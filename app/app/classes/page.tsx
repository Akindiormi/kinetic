import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { bookSessionAction } from "./actions";

type SessionRow = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  capacity_override: number | null;
  classes: { title: string; description: string | null; capacity: number | null; locations: { name: string; timezone: string } | null } | null;
};

function formatGymTime(value: string, timezone: string | null | undefined, includeDate = false) {
  const options: Intl.DateTimeFormatOptions = includeDate
    ? { weekday: "short", month: "short", day: "numeric", timeZone: timezone || "UTC", timeZoneName: "short" }
    : { hour: "numeric", minute: "2-digit", timeZone: timezone || "UTC", timeZoneName: "short" };
  try { return new Intl.DateTimeFormat("en-US", options).format(new Date(value)); }
  catch { return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(value)); }
}

export default async function MemberClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.rpc("refresh_waitlist_offers");\n  const [{ data: rows }, { data: myBookings }, { data: myWaitlist }] = await Promise.all([
    supabase.from("class_sessions").select("id,starts_at,ends_at,status,capacity_override,classes!inner(title,description,capacity,locations(name,timezone))").eq("status", "scheduled").gte("starts_at", new Date().toISOString()).order("starts_at").limit(50),
    supabase.from("bookings").select("session_id,status").eq("user_id", user.id).in("status", ["requested","confirmed","attended"]),
    supabase.from("waitlist_entries").select("session_id,status,position").eq("user_id", user.id).in("status", ["waiting","offered"]),
  ]);
  const sessions = (rows ?? []) as unknown as SessionRow[];
  const waitlistMap = new Map((myWaitlist ?? []).map((entry) => [entry.session_id, entry]));
  const bookingMap = new Map((myBookings ?? []).map((b) => [b.session_id, { status: b.status, position: null as number | null, source: waitlistMap.get(b.session_id)?.status === "offered" ? "promoted" : "booking" }]));
  for (const entry of myWaitlist ?? []) {
    if (!bookingMap.has(entry.session_id)) {
      bookingMap.set(entry.session_id, { status: entry.status, position: entry.position, source: "waitlist" });
    }
  }
  const params = await searchParams;
  const messages: Record<string, {text:string; tone:string}> = {
    confirmed: {text:"Your place is confirmed. We look forward to seeing you.",tone:"bg-green-50 text-green-800"},
    requested: {text:"Your booking request has been sent for gym approval.",tone:"bg-amber-50 text-amber-800"},
    waitlisted: {text:"You have been added to the waitlist for this session.",tone:"bg-amber-50 text-amber-800"},
    disabled: {text:"Online booking has not been enabled by this gym yet.",tone:"bg-[#fff4ed] text-[#9b4b25]"},
    full: {text:"This session is full and the waitlist is not enabled.",tone:"bg-amber-50 text-amber-800"},
    exists: {text:"You already have an active booking for this session.",tone:"bg-blue-50 text-blue-800"},
    error: {text:"We could not complete that booking. Please try again.",tone:"bg-red-50 text-red-800"},
    invalid: {text:"Choose a session to continue.",tone:"bg-amber-50 text-amber-800"},
  };
  const notice = params.booking ? messages[params.booking] : null;

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><Link href="/app" className="text-xs font-bold">MY SPACE</Link></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">YOUR TRAINING CALENDAR</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">FIND YOUR<br/>NEXT SESSION<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Explore upcoming classes published by your gym. Booking availability and waitlist access are controlled by your gym.</p></section>
        {notice && <p role="status" className={`mt-5 rounded-2xl p-4 text-sm ${notice.tone}`}>{notice.text}</p>}
        <div className="mt-8 flex items-center gap-3"><CalendarDays className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">UPCOMING</p><h2 className="display-font text-2xl font-black">AVAILABLE SESSIONS</h2></div></div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {sessions.length ? sessions.map((session) => {
            const cls = session.classes;
            const booking = bookingMap.get(session.id);
            const booked = booking?.status;
            const capacity = session.capacity_override ?? cls?.capacity;
            return <article key={session.id} className="rounded-[24px] bg-white p-6">
              <div className="flex items-start justify-between gap-3"><div><p className="section-label text-[#ee7640]">{cls?.locations?.name ?? "GYM SESSION"}</p><h3 className="display-font mt-2 text-2xl font-black tracking-[-.05em]">{cls?.title ?? "Class"}</h3></div><span className="rounded-full bg-[#f3f2ef] px-3 py-2 text-xs font-bold">{capacity ? `Capacity ${capacity}` : "Open capacity"}</span></div>
              {cls?.description && <p className="mt-3 text-sm leading-6 text-black/55">{cls.description}</p>}
              <div className="mt-5 flex flex-wrap gap-4 text-xs text-black/55"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{formatGymTime(session.starts_at, cls?.locations?.timezone, true)}</span><span className="inline-flex items-center gap-2"><Clock3 size={14}/>{formatGymTime(session.starts_at, cls?.locations?.timezone)} – {formatGymTime(session.ends_at, cls?.locations?.timezone)}</span></div>
              <div className="mt-6 border-t border-black/10 pt-4">{booking ? <div className="space-y-1"><p className={`text-xs font-bold ${booking.source === "booking" && booked === "confirmed" ? "text-green-700" : "text-amber-700"}`}>YOUR STATUS: {booking.source === "promoted" ? (booked === "requested" ? "PROMOTED FROM WAITLIST — AWAITING APPROVAL" : "PROMOTED FROM WAITLIST — CONFIRMED") : booked === "waiting" ? "WAITLISTED" : booked === "offered" ? "WAITLIST OFFER — ACCEPT IN MY BOOKINGS" : booked.toUpperCase()}</p>{booking.position !== null && <p className="text-xs text-black/50">Waitlist position: {booking.position}</p>}{booking.source === "promoted" && <p className="text-xs text-black/50">Your waitlist offer has been sent. Accept it from My Bookings before the deadline.</p>}</div> : <form action={bookSessionAction}><input type="hidden" name="session_id" value={session.id}/><button className="orange-button pill w-full px-5 py-3.5 text-xs font-extrabold">REQUEST A PLACE</button></form>}</div>
            </article>;
          }) : <div className="rounded-[24px] bg-white p-8 md:col-span-2"><h3 className="font-bold">No upcoming sessions yet.</h3><p className="mt-2 text-sm text-black/50">Your gym has not published a schedule. Check back when new classes are added.</p></div>}
        </div>
      </div>
    </main>
  );
}
