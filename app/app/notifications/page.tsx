import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";

type NotificationRow = {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  href: string;
  read_at: string | null;
  created_at: string;
};

export default async function MemberNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const [{ data }, params] = await Promise.all([
    supabase.from("member_notifications")
      .select("id,notification_type,title,body,href,read_at,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    searchParams,
  ]);
  const notifications = (data ?? []) as NotificationRow[];
  const unread = notifications.filter((item) => !item.read_at).length;
  const notice = params.result === "all-read" ? "All notifications marked as read." :
    params.result === "error" ? "We could not update that notification." :
    params.result === "invalid" ? "Choose a notification to continue." : null;

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]">
        <div className="container-wide flex h-20 items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <Link href="/app" className="text-xs font-bold">MY SPACE</Link>
        </div>
      </header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
        <section className="mt-7 rounded-[28px] bg-[#161616] p-7 text-white md:p-9">
          <Bell className="text-[#ee7640]" size={22}/>
          <p className="section-label mt-4 text-[#ee7640]">YOUR UPDATES</p>
          <h1 className="display-font mt-2 text-4xl font-black md:text-5xl">NOTIFICATIONS<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-3 text-sm text-white/55">{unread} unread {unread === 1 ? "notification" : "notifications"}.</p>
        </section>
        {notice && <p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm">{notice}</p>}
        <div className="mt-7 flex items-center justify-between gap-4">
          <div><p className="section-label text-[#ee7640]">RECENT ACTIVITY</p><h2 className="display-font text-2xl font-black">YOUR INBOX</h2></div>
          {unread > 0 && <form action={markAllNotificationsReadAction}><button className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-3 text-xs font-bold"><CheckCheck size={15}/> MARK ALL READ</button></form>}
        </div>
        <div className="mt-5 space-y-3">
          {notifications.length ? notifications.map((item) => (
            <article key={item.id} className={`rounded-[22px] border p-5 ${item.read_at ? "border-black/5 bg-white" : "border-[#ee7640]/35 bg-white"}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#ee7640]">{item.notification_type.replaceAll("_", " ")}</p><h3 className="mt-1 font-bold">{item.title}</h3></div>
                {!item.read_at && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#ee7640]" aria-label="Unread"/>}
              </div>
              <p className="mt-2 text-sm leading-6 text-black/55">{item.body}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-[11px] text-black/35">{new Date(item.created_at).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</span>
                <form action={markNotificationReadAction}>
                  <input type="hidden" name="notification_id" value={item.id}/>
                  <input type="hidden" name="href" value={item.href}/>
                  <button className="rounded-full bg-[#161616] px-4 py-2 text-[10px] font-bold text-white">{item.read_at ? "OPEN" : "VIEW UPDATE"}</button>
                </form>
              </div>
            </article>
          )) : <p className="rounded-[22px] bg-white p-7 text-sm text-black/50">You’re all caught up. New class and account updates will appear here.</p>}
        </div>
        <p className="mt-7 text-xs leading-5 text-black/40">These are in-app notifications. Email and SMS delivery are not connected yet.</p>
      </div>
    </main>
  );
}
