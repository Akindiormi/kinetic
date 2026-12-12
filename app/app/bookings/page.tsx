import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cancelBookingAction } from "./actions";

type BookingRow = {
  id: string;
  session_id: string;
  status: string;
  created_at: string;
  class_sessions: {
    starts_at: string;
    ends_at: string;
    status: string;
    classes: { title: string; locations: { name: string } | null } | null;
  } | null;
};

export default async function MemberBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: rows }, params] = await Promise.all([
    supabase.from("bookings").select("id,session_id,status,created_at,class_sessions!inner(starts_at,ends_at,status,classes(title,locations(name)))").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    searchParams,
  ]);
  const bookings = (rows ?? []) as unknown as BookingRow[];
  const notices: Record<string,string> = {
    cancelled: "Your booking has been cancelled.",
    cutoff: "The cancellation cutoff set by your gym has passed.",
    "not-cancellable": "This booking can no longer be cancelled online.",
    invalid: "Choose a booking to continue.",
    error: "We could not cancel this booking. Please try again.",
  };

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><Link href="/app" className="text-xs font-bold">MY SPACE</Link></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">YOUR SCHEDULE</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">MY BOOKINGS<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Review your class requests and confirmed places. Cancellation follows the rules set by your gym.</p></section>
        {params.result && notices[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
        <div className="mt-8 space-y-3">
          {bookings.length ? bookings.map((booking) => {
            const session = booking.class_sessions;
            const canCancel = ["requested","confirmed"].includes(booking.status) && !!session && session.starts_at > new Date().toISOString();
            return <article key={booking.id} className="rounded-[24px] bg-white p-6 md:flex md:items-center md:justify-between md:gap-6">
              <div><p className="section-label text-[#ee7640]">{session?.classes?.locations?.name ?? "GYM SESSION"}</p><h2 className="mt-2 text-lg font-bold">{session?.classes?.title ?? "Class session"}</h2><div className="mt-2 flex flex-wrap gap-4 text-xs text-black/50"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{session ? new Date(session.starts_at).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}) : "Date unavailable"}</span><span className="inline-flex items-center gap-2"><Clock3 size={14}/>{session ? new Date(session.starts_at).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}) : ""}</span></div></div>
              <div className="mt-5 flex flex-wrap items-center gap-3 md:mt-0"><span className="rounded-full bg-[#f3f2ef] px-4 py-2 text-xs font-bold">{booking.status.toUpperCase()}</span>{canCancel && <form action={cancelBookingAction}><input type="hidden" name="session_id" value={booking.session_id}/><button className="rounded-full border border-black/15 px-4 py-2 text-xs font-bold">CANCEL BOOKING</button></form>}</div>
            </article>;
          }) : <div className="rounded-[24px] bg-white p-8"><h2 className="font-bold">No bookings yet.</h2><p className="mt-2 text-sm text-black/50">Browse the class schedule to find your next session.</p><Link href="/app/classes" className="mt-5 inline-flex rounded-full bg-[#ee7640] px-5 py-3 text-xs font-bold text-white">BROWSE CLASSES</Link></div>}
        </div>
      </div>
    </main>
  );
}
