import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  ChevronRight,
  CreditCard,
  Dumbbell,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function PlatformAdminPage() {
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

  const [locations, profiles, classes, memberships] = await Promise.all([
    supabase.from("locations").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("classes").select("id", { count: "exact", head: true }),
    supabase.from("memberships").select("id", { count: "exact", head: true }),
  ]);

  const metrics = [
    { label: "Gym locations", count: locations.count, error: locations.error, icon: Building2, note: "Across the network" },
    { label: "User profiles", count: profiles.count, error: profiles.error, icon: Users, note: "Registered profiles" },
    { label: "Classes", count: classes.count, error: classes.error, icon: Dumbbell, note: "Available class records" },
    { label: "Memberships", count: memberships.count, error: memberships.error, icon: CreditCard, note: "Membership records" },
  ];

  async function signOut() {
    "use server";
    const client = await createClient();
    await client.auth.signOut();
    redirect("/login");
  }

  const email = user.email ?? "Administrator";

  return (
    <main className="min-h-screen bg-[#f5f4f1] text-[#161616]">
      <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden border-r border-black/[0.07] bg-[#fbfaf8] lg:flex lg:flex-col">
          <div className="flex h-[82px] items-center border-b border-black/[0.07] px-7">
            <Link href="/" aria-label="KINETIC home" className="display-font text-[22px] font-black tracking-[-.09em]">
              KINETIC<span className="text-[#ee7640]">.</span>
            </Link>
          </div>
          <div className="px-5 pt-8">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[.2em] text-black/35">Workspace</p>
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#161616] px-4 py-3.5 text-white shadow-[0_10px_24px_rgba(22,22,22,.12)]">
              <LayoutDashboard size={17} className="text-[#ee7640]" />
              <span className="text-[13px] font-semibold">Overview</span>
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#ee7640]" />
            </div>
          </div>
          <div className="mt-auto p-5">
            <div className="rounded-2xl border border-black/[0.07] bg-white p-4">
              <div className="flex items-center gap-2 text-[#ee7640]">
                <ShieldCheck size={16} />
                <span className="text-[10px] font-extrabold uppercase tracking-[.16em]">Platform admin</span>
              </div>
              <p className="mt-3 break-all text-xs font-semibold leading-5 text-black/70">{email}</p>
              <p className="mt-1 text-[11px] text-black/40">Global access enabled</p>
            </div>
            <form action={signOut} className="mt-3">
              <button className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-xs font-bold text-black/55 transition hover:bg-black/[0.04] hover:text-black">
                <LogOut size={16} /> Sign out
              </button>
            </form>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-black/[0.07] bg-[#f5f4f1]/90 backdrop-blur-xl">
            <div className="flex h-[72px] items-center justify-between px-5 sm:px-8 xl:px-12">
              <div className="flex items-center gap-3 lg:hidden">
                <Link href="/" className="display-font text-xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
                <span className="h-5 w-px bg-black/10" />
                <span className="text-[11px] font-bold text-black/45">ADMIN</span>
              </div>
              <div className="hidden lg:block">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-black/35">KINETIC / PLATFORM</p>
                <p className="mt-1 text-xs font-semibold text-black/65">Global workspace</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden rounded-full border border-[#ee7640]/20 bg-[#ee7640]/[0.08] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[.12em] text-[#b94f22] sm:inline-flex">
                  <span className="mr-2 mt-0.5 h-1.5 w-1.5 rounded-full bg-[#ee7640]" /> Admin session
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#161616] text-[11px] font-black text-white">
                  {(email[0] ?? "A").toUpperCase()}
                </div>
                <form action={signOut} className="lg:hidden">
                  <button aria-label="Sign out" className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white">
                    <LogOut size={15} />
                  </button>
                </form>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1480px] px-5 pb-12 pt-8 sm:px-8 sm:pt-10 xl:px-12">
            <section className="relative isolate overflow-hidden rounded-[28px] bg-[#171717] px-6 py-8 text-white shadow-[0_22px_60px_rgba(22,22,22,.10)] sm:px-9 sm:py-10 xl:px-12 xl:py-12">
              <div className="absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full border-[48px] border-[#ee7640]/[0.08]" />
              <div className="absolute -bottom-36 right-[18%] -z-10 h-72 w-72 rounded-full bg-[#ee7640]/[0.10] blur-3xl" />
              <div className="flex flex-wrap items-center gap-2 text-[#ee7640]">
                <Activity size={15} />
                <p className="text-[10px] font-extrabold uppercase tracking-[.22em]">Platform command centre</p>
                <span className="mx-1 h-1 w-1 rounded-full bg-white/25" />
                <span className="text-[10px] font-semibold uppercase tracking-[.14em] text-white/40">Global overview</span>
              </div>
              <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-end">
                <div>
                  <h1 className="display-font max-w-3xl text-[clamp(2.1rem,5vw,4.5rem)] font-black leading-[1.04] tracking-[-.075em]">
                    RUN THE<br className="sm:hidden" /> BIG PICTURE<span className="text-[#ee7640]">.</span>
                  </h1>
                  <p className="mt-5 max-w-xl text-sm leading-7 text-white/55">
                    Your global view of KINETIC. Keep an eye on the network, people, classes and memberships from one place.
                  </p>
                </div>
                <Link href="/" className="inline-flex w-fit items-center gap-3 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3 text-[11px] font-extrabold uppercase tracking-[.1em] text-white transition hover:border-[#ee7640]/60 hover:bg-white/10">
                  View public site <ExternalLink size={14} className="text-[#ee7640]" />
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-[10px] font-semibold uppercase tracking-[.13em] text-white/40">
                <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#ee7640]" /> Access verified</span>
                <span>Signed in as {email}</span>
              </div>
            </section>

            <section className="mt-9">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#ee7640]">Network snapshot</p>
                  <h2 className="display-font mt-2 text-xl font-black tracking-[-.06em] sm:text-2xl">THE NUMBERS.</h2>
                </div>
                <p className="text-xs text-black/40">Live totals from your platform database</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                {metrics.map(({ label, count, error: metricError, icon: Icon, note }, index) => (
                  <article key={label} className="group relative overflow-hidden rounded-[22px] border border-black/[0.06] bg-white p-5 shadow-[0_5px_22px_rgba(22,22,22,.025)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(22,22,22,.07)] sm:p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#ee7640]/[0.10] text-[#d9622d]">
                        <Icon size={19} strokeWidth={1.8} />
                      </div>
                      <span className="text-[10px] font-bold tabular-nums text-black/25">0{index + 1}</span>
                    </div>
                    <p className="mt-7 text-[10px] font-extrabold uppercase tracking-[.16em] text-black/40">{label}</p>
                    <p className="display-font mt-2 text-[2.35rem] font-black leading-none tracking-[-.07em] tabular-nums">
                      {metricError ? "—" : (count ?? 0).toLocaleString()}
                    </p>
                    <p className="mt-3 text-[11px] text-black/40">{metricError ? "Unable to load this total" : note}</p>
                    <div className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#ee7640] transition-all duration-300 group-hover:w-full" />
                  </article>
                ))}
              </div>
            </section>

            <section className="mt-6 grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
              <article className="rounded-[24px] border border-black/[0.06] bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2 text-[#ee7640]">
                  <ShieldCheck size={17} />
                  <p className="text-[10px] font-extrabold uppercase tracking-[.18em]">Access & security</p>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="display-font text-xl font-black tracking-[-.06em] sm:text-2xl">YOU’RE IN CONTROL.</h2>
                    <p className="mt-2 max-w-lg text-xs leading-6 text-black/50">This account has the platform administrator role. Access is checked on the server before this dashboard is shown.</p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#eef6ef] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[.1em] text-[#327247]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#39945a]" /> Active
                  </span>
                </div>
                <div className="mt-6 grid gap-3 border-t border-black/[0.06] pt-5 sm:grid-cols-2">
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-[.16em] text-black/35">Account</p>
                    <p className="mt-2 break-all text-xs font-semibold text-black/75">{email}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-[.16em] text-black/35">Permission level</p>
                    <p className="mt-2 text-xs font-semibold text-black/75">Global platform administrator</p>
                  </div>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-[24px] bg-[#ee7640] p-6 text-white sm:p-8">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-white/65">Keep building</p>
                  <h2 className="display-font mt-4 text-2xl font-black leading-[1.12] tracking-[-.07em] sm:text-3xl">ONE PLATFORM.<br />A BIGGER<br />FITNESS WORLD.</h2>
                  <p className="mt-4 max-w-sm text-xs leading-6 text-white/80">Manage the experience from the platform level while keeping each gym’s operations connected.</p>
                </div>
                <Link href="/" className="mt-8 inline-flex w-fit items-center gap-3 rounded-full bg-white px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.1em] text-[#161616] transition hover:-translate-y-0.5">
                  Explore KINETIC <ArrowUpRight size={15} />
                </Link>
              </article>
            </section>

            <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-black/[0.07] pt-5 text-[10px] font-semibold uppercase tracking-[.12em] text-black/30 sm:flex-row">
              <span>© {new Date().getFullYear()} KINETIC PLATFORM</span>
              <span className="flex items-center gap-2">MOVE WITH PURPOSE <ChevronRight size={12} className="text-[#ee7640]" /></span>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
