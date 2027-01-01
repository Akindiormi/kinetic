import { redirect } from "next/navigation";
import Link from "next/link";
import { BarChart3, Building2, CalendarDays, Home, LogOut, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function PlatformAdminPage({ searchParams }: { searchParams?: Promise<{ filter?: string }> }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: adminRole } = await supabase
    .from("role_assignments")
    .select("id")
    .eq("user_id", user.id)
    .eq("role", "platform_admin")
    .is("location_id", null)
    .maybeSingle();

  if (!adminRole) redirect("/app");

  const now = new Date();
  const zone = "Africa/Lagos";
  const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now) + "T00:00:00+01:00").toISOString();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: zone }).format(now));
  const greeting = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const head = { count: "exact", head: true } as const;

  const [gyms, members, classes, bookings, visits, plans, requests, recentVisits, newUsers] = await Promise.all([
    supabase.from("locations").select("id,name,address,is_active", { count: "exact" }).order("name").limit(20),
    supabase.from("profiles").select("id", head),
    supabase.from("class_sessions").select("id", head).gte("starts_at", now.toISOString()),
    supabase.from("bookings").select("id", head).gte("created_at", today),
    supabase.from("check_ins").select("id", head).gte("checked_in_at", today),
    supabase.from("memberships").select("id", head).eq("status", "active"),
    supabase.from("membership_requests").select("id", head).eq("status", "pending"),
    supabase.from("check_ins").select("id,checked_in_at").order("checked_in_at", { ascending: false }).limit(5),
    supabase.from("profiles").select("id,full_name,created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const n = (r: { count: number | null; error: unknown }) => (r.error ? "—" : (r.count ?? 0).toLocaleString());

  const live = [
    ...(recentVisits.data ?? []).map((v) => ({ key: v.id, text: "Member checked in", at: v.checked_in_at })),
    ...(newUsers.data ?? []).map((u) => ({ key: u.id, text: `${u.full_name?.trim() || "New user"} joined`, at: u.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const when = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(d));

  const needs = [
    ...(requests.count ? [{ title: `${requests.count} membership request${requests.count > 1 ? "s" : ""}`, note: "Waiting for a decision", href: "/app/management/memberships/requests", cta: "Review" }] : []),
    ...(!gyms.error && !gyms.count ? [{ title: "No gyms yet", note: "Members, classes and check-ins start once a gym exists.", href: "/app/management", cta: "Open management" }] : []),
  ];

  const filter = (await searchParams)?.filter ?? "all";
  const shown = (gyms.data ?? []).filter((g) => filter === "all" || g.is_active === (filter === "active"));

  async function signOut() {
    "use server";
    const client = await createClient();
    await client.auth.signOut();
    redirect("/login");
  }

  const card = "rounded-[24px] bg-white p-6";
  const nav = [
    { href: "/app/admin", label: "Today", icon: Home },
    { href: "#gyms", label: "Gyms", icon: Building2 },
    { href: "/app/management/members", label: "Members", icon: Users },
    { href: "/app/management/classes", label: "Classes", icon: CalendarDays },
    { href: "/app/management/reports", label: "Reports", icon: BarChart3 },
  ];

  return (
    <main className="min-h-screen bg-[#faf9f7] pb-32 text-[#161616]" style={{ backgroundImage: "radial-gradient(circle at 100% 0, rgba(238,118,64,.22), transparent 420px)" }}>
      <div className="mx-auto max-w-xl px-4 pt-6">
        <header className="flex items-center gap-3">
          <span className="display-font flex h-12 w-12 items-center justify-center rounded-2xl bg-[#161616] text-lg text-white">K<span className="text-[#ee7640]">.</span></span>
          <div className="min-w-0 flex-1"><p className="text-sm font-bold">KINETIC Admin</p><p className="text-xs text-black/60">{new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(now)}</p></div>
          <form action={signOut}><button aria-label="Sign out" className="flex w-11 items-center justify-center rounded-full bg-white"><LogOut size={18} /></button></form>
        </header>

        <h1 className="mt-8 text-4xl tracking-tight">{greeting}, <strong>Admin.</strong></h1>
        <p className="mt-2 text-sm text-black/60">Here is your gym network right now.</p>

        <section className={`${card} relative mt-6 overflow-hidden`}>
          <span aria-hidden className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[#ee7640]" />
          <p className="text-sm text-black/60">Today</p>
          <p className="mt-4 flex items-baseline gap-2"><span className="display-font text-6xl">{n(visits)}</span><span className="text-base">check-ins</span></p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
            {[`${n(members)} users`, `${n(plans)} active memberships`, `${n(classes)} upcoming classes`, `${n(bookings)} bookings today`].map((t) => <span key={t} className="rounded-full bg-[#ee7640]/15 px-3 py-2">{t}</span>)}
          </div>
        </section>

        <h2 className="mt-8 text-sm text-black/60">Needs you</h2>
        {needs.length ? needs.map((item) => (
          <article key={item.title} className={`${card} mt-3`}>
            <p className="font-bold">{item.title}</p><p className="mt-1 text-sm text-black/60">{item.note}</p>
            <Link href={item.href} className="mt-4 inline-flex rounded-full bg-[#161616] px-6 py-4 text-sm font-bold text-white">{item.cta}</Link>
          </article>
        )) : <p className={`${card} mt-3 text-sm text-black/60`}>{requests.error ? "Could not load requests." : "You’re all caught up."}</p>}

        <h2 className="mt-8 text-sm text-black/60">Latest activity</h2>
        <ul className="mt-3 divide-y divide-black/5 rounded-[24px] bg-white px-6">
          {live.length ? live.map((e) => <li key={e.key} className="flex justify-between gap-3 py-4 text-sm"><span className="min-w-0 truncate font-bold">{e.text}</span><span className="shrink-0 text-xs text-black/60">{when(e.at)}</span></li>) : <li className="py-4 text-sm text-black/60">Nothing yet.</li>}
        </ul>

        <section id="gyms" className="mt-10 scroll-mt-6">
          <h2 className="text-3xl tracking-tight">Your <strong>gyms.</strong></h2>
          <div className="mt-4 flex gap-2">
            {["all", "active", "paused"].map((f) => <Link key={f} href={`/app/admin?filter=${f}#gyms`} className={`inline-flex rounded-full px-5 py-3 text-sm font-bold capitalize ${filter === f ? "bg-[#161616] text-white" : "bg-white"}`}>{f}</Link>)}
          </div>
          {shown.length ? shown.map((g) => (
            <article key={g.id} className={`${card} mt-3 flex items-center gap-4`}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-[#ee7640] text-sm font-bold">{g.name.slice(0, 2).toUpperCase()}</span>
              <div className="min-w-0"><p className="truncate font-bold">{g.name}</p><p className="truncate text-sm text-black/60">{(typeof g.address === "string" ? g.address : Object.values(g.address ?? {}).filter(Boolean).join(", ")) || "No address"}</p><p className="mt-1 text-xs font-bold">{g.is_active ? "Active" : "Paused"}</p></div>
            </article>
          )) : <p className={`${card} mt-3 text-sm text-black/60`}>{gyms.error ? "Could not load gyms." : "No gyms here yet."}</p>}
        </section>
      </div>

      <nav aria-label="Admin" className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-md justify-between rounded-full bg-white p-2 shadow-[0_8px_28px_rgba(22,22,22,.12)]">
        {nav.map(({ href, label, icon: Icon }, i) => (
          <Link key={label} href={href} aria-label={label} className={`flex h-12 items-center justify-center gap-2 rounded-full text-sm font-bold ${i === 0 ? "bg-[#161616] px-5 text-white" : "w-12"}`}><Icon size={20} />{i === 0 ? label : null}</Link>
        ))}
      </nav>
    </main>
  );
}
