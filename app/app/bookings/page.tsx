import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { acceptWaitlistOfferAction, cancelBookingAction, declineWaitlistOfferAction } from "./actions";

type WaitlistOfferRow = {
  id: string;
  session_id: string;
  position: number;
  offered_at: string | null;
  offer_expires_at: string | null;
  class_sessions: { starts_at: string; ends_at: string; classes: { title: string; locations: { name: string; timezone: string } | null } | null } | null;
};

type BookingRow = {
  id: string;
  session_id: string;
  status: string;
  created_at: string;
  class_sessions: {
    starts_at: string;
    ends_at: string;
    status: string;
    classes: { title: string; locations: { name: string; timezone: string } | null } | null;
  } | null;
};

function formatGymTime(value: string, timezone: string | null | undefined, includeDate = false) {
  const options: Intl.DateTimeFormatOptions = includeDate
    ? { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: timezone || "UTC", timeZoneName: "short" }
    : { hour: "numeric", minute: "2-digit", timeZone: timezone || "UTC", timeZoneName: "short" };
  try { return new Intl.DateTimeFormat("en-US", options).format(new Date(value)); }
  catch { return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(value)); }
}

export default async function MemberBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.rpc("refresh_waitlist_offers");
  const [{ data: rows }, { data: promotedRows }, { data: offerRows }, params] = await Promise.all([
    supabase.from("bookings").select("id,session_id,status,created_at,class_sessions!inner(starts_at,ends_at,status,classes(title,locations(name,timezone)))").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("waitlist_entries").select("session_id,status").eq("user_id", user.id).eq("status", "offered"),
    supabase.from("waitlist_entries").select("id,session_id,position,offered_at,offer_expires_at,class_sessions!inner(starts_at,ends_at,classes(title,locations(name,timezone)))").eq("user_id", user.id).eq("status", "offered").order("offer_expires_at"),
    searchParams,
  ]);
  const bookings = (rows ?? []) as unknown as BookingRow[];
  const offers = (offerRows ?? []) as unknown as WaitlistOfferRow[];
  const now = Date.now();
  const upcoming = bookings.filter((booking) => booking.class_sessions && new Date(booking.class_sessions.starts_at).getTime() > now && ["requested", "confirmed"].includes(booking.status));
  const history = bookings.filter((booking) => !upcoming.includes(booking));
  const statusLabels: Record<string, string> = { requested: "AWAITING APPROVAL", confirmed: "CONFIRMED", attended: "ATTENDED", cancelled: "CANCELLED", no_show: "MISSED" };
  const promotedSessionIds = new Set((promotedRows ?? []).map((entry) => entry.session_id));
  const notices: Record<string,string> = {
    cancelled: "Your booking has been cancelled.",
    cutoff: "The cancellation cutoff set by your gym has passed.",
    "not-cancellable": "This booking can no longer be cancelled online.",
    invalid: "Choose a booking to continue.",
    error: "We could not cancel this booking. Please try again.",
    "offer-accepted": "You accepted the waitlist offer. Your place is confirmed.",
    "offer-requested": "You accepted the offer. Your booking is awaiting gym approval.",
    "offer-expired": "That waitlist offer has expired. The next person has been considered.",
    "offer-unavailable": "That place is no longer available. The waitlist has been updated.",
    "offer-declined": "You declined the offer. The next person can now be offered the place.",
    "offer-invalid": "There is no active waitlist offer for that session.",
    "offer-error": "We could not process that waitlist offer. Please refresh and try again.",
  };

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><Link href="/app" className="text-xs font-bold">MY SPACE</Link></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">YOUR SCHEDULE</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">MY BOOKINGS<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Review your class requests and confirmed places. Cancellation follows the rules set by your gym.</p></section>
        {params.result && notices[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
        {offers.length > 0 && <section className="mt-8">
          <div className="mb-4"><p className="section-label text-[#ee7640]">A PLACE HAS OPENED UP</p><h2 className="display-font text-2xl font-black">WAITLIST OFFERS</h2><p className="mt-2 text-sm text-black/50">Accept before the deadline to turn the offer into a booking. If you decline or the offer expires, the next member gets the opportunity.</p></div>
          <div className="space-y-3">
            {offers.map((offer) => {
              const session = offer.class_sessions;
              const expiry = offer.offer_expires_at ? new Date(offer.offer_expires_at) : null;
              return <article key={offer.id} className="rounded-[24px] border border-[#ee7640]/30 bg-white p-6 md:flex md:items-center md:justify-between md:gap-6">
                <div><p className="section-label text-[#ee7640]">{session?.classes?.locations?.name ?? "GYM SESSION"}</p><h3 className="mt-2 text-lg font-bold">{session?.classes?.title ?? "Class session"}</h3><div className="mt-2 flex flex-wrap gap-4 text-xs text-black/50"><span>{session ? formatGymTime(session.starts_at, session.classes?.locations?.timezone, true) : "Date unavailable"}</span><span>{expiry ? `Offer expires ${expiry.toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}` : "Offer deadline unavailable"}</span></div></div>
                <div className="mt-5 flex flex-wrap gap-3 md:mt-0"><form action={acceptWaitlistOfferAction}><input type="hidden" name="session_id" value={offer.session_id}/><button className="rounded-full bg-[#ee7640] px-5 py-3 text-xs font-bold text-white">ACCEPT PLACE</button></form><form action={declineWaitlistOfferAction}><input type="hidden" name="session_id" value={offer.session_id}/><button className="rounded-full border border-black/15 px-5 py-3 text-xs font-bold">DECLINE</button></form></div>
              </article>;
            })}
          </div>
        </section>}
        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4"><div><p className="section-label text-[#ee7640]">COMING UP</p><h2 className="display-font text-2xl font-black">UPCOMING BOOKINGS</h2></div><span className="text-xs font-bold text-black/45">{upcoming.length} {upcoming.length === 1 ? "SESSION" : "SESSIONS"}</span></div>
          <div className="space-y-3">
            {upcoming.length ? upcoming.map((booking) => {
              const session = booking.class_sessions;
              const canCancel = !!session && session.starts_at > new Date().toISOString();
              return <article key={booking.id} className="rounded-[24px] bg-white p-6 md:flex md:items-center md:justify-between md:gap-6">
                <div><p className="section-label text-[#ee7640]">{session?.classes?.locations?.name ?? "GYM SESSION"}</p><h3 className="mt-2 text-lg font-bold">{session?.classes?.title ?? "Class session"}</h3><div className="mt-2 flex flex-wrap gap-4 text-xs text-black/50"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{session ? formatGymTime(session.starts_at, session.classes?.locations?.timezone, true) : "Date unavailable"}</span><span className="inline-flex items-center gap-2"><Clock3 size={14}/>{session ? `${formatGymTime(session.starts_at, session.classes?.locations?.timezone)} – ${formatGymTime(session.ends_at, session.classes?.locations?.timezone)}` : ""}</span></div></div>
                <div className="mt-5 flex flex-wrap items-center gap-3 md:mt-0"><span className="rounded-full bg-[#f3f2ef] px-4 py-2 text-xs font-bold">{promotedSessionIds.has(booking.session_id) ? (booking.status === "requested" ? "PROMOTED — AWAITING APPROVAL" : "PROMOTED FROM WAITLIST — CONFIRMED") : statusLabels[booking.status] ?? booking.status.toUpperCase()}</span>{canCancel && <form action={cancelBookingAction}><input type="hidden" name="session_id" value={booking.session_id}/><button className="rounded-full border border-black/15 px-4 py-2 text-xs font-bold">CANCEL BOOKING</button></form>}</div>
              </article>;
            }) : <div className="rounded-[24px] bg-white p-7"><h3 className="font-bold">Nothing booked yet.</h3><p className="mt-2 text-sm text-black/50">Find a class and reserve a place when your gym has enabled online booking.</p><Link href="/app/classes" className="mt-5 inline-flex rounded-full bg-[#ee7640] px-5 py-3 text-xs font-bold text-white">BROWSE CLASSES</Link></div>}
          </div>
        </section>
        <section className="mt-10">
          <div className="mb-4 flex items-end justify-between gap-4"><div><p className="section-label text-[#ee7640]">YOUR RECORD</p><h2 className="display-font text-2xl font-black">PAST & CANCELLED</h2></div><span className="text-xs font-bold text-black/45">{history.length} {history.length === 1 ? "RECORD" : "RECORDS"}</span></div>
          <div className="space-y-3">
            {history.length ? history.map((booking) => {
              const session = booking.class_sessions;
              return <article key={booking.id} className="rounded-[24px] bg-white p-6 md:flex md:items-center md:justify-between md:gap-6">
                <div><p className="section-label text-[#ee7640]">{session?.classes?.locations?.name ?? "GYM SESSION"}</p><h3 className="mt-2 text-lg font-bold">{session?.classes?.title ?? "Class session"}</h3><div className="mt-2 flex flex-wrap gap-4 text-xs text-black/50"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{session ? new Date(session.starts_at).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}) : "Date unavailable"}</span><span className="inline-flex items-center gap-2"><Clock3 size={14}/>{session ? `${new Date(session.starts_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})} – ${new Date(session.ends_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}` : ""}</span></div></div>
                <span className="mt-5 inline-flex rounded-full bg-[#f3f2ef] px-4 py-2 text-xs font-bold md:mt-0">{statusLabels[booking.status] ?? booking.status.toUpperCase()}</span>
              </article>;
            }) : <p className="rounded-[24px] bg-white p-7 text-sm text-black/50">Your completed and cancelled class records will appear here.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
