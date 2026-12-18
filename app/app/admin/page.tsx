import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LogOut, Building2, Users, Dumbbell, CreditCard, ShieldCheck } from "lucide-react";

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

  const cards = [
    { label: "GYM LOCATIONS", value: locations.count ?? 0, icon: Building2 },
    { label: "USER PROFILES", value: profiles.count ?? 0, icon: Users },
    { label: "CLASSES", value: classes.count ?? 0, icon: Dumbbell },
    { label: "MEMBERSHIPS", value: memberships.count ?? 0, icon: CreditCard },
  ];

  async function signOut() {
    "use server";
    const client = await createClient();
    await client.auth.signOut();
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]">
        <div className="container-wide flex h-20 items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <form action={signOut}><button className="flex items-center gap-2 text-xs font-bold"><LogOut size={16}/> SIGN OUT</button></form>
        </div>
      </header>
      <div className="container-wide py-10 md:py-14">
        <section className="rounded-[30px] bg-[#161616] p-7 text-white md:p-10">
          <div className="flex items-center gap-3 text-[#ee7640]"><ShieldCheck size={22}/><p className="section-label">PLATFORM CONTROL</p></div>
          <h1 className="display-font mt-5 text-4xl font-black tracking-[-.08em] md:text-6xl">ADMIN OVERVIEW<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60">Global KINETIC administration. Review platform-wide activity and manage the gyms, people and services operating across the network.</p>
          <p className="mt-5 text-xs text-white/50">SIGNED IN AS {user.email}</p>
        </section>
        <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, icon: Icon }) => (
            <article key={label} className="rounded-[22px] bg-white p-6">
              <Icon className="text-[#ee7640]" size={22}/>
              <p className="section-label mt-5 text-black/45">{label}</p>
              <p className="mt-2 text-3xl font-black tabular-nums">{value.toLocaleString()}</p>
            </article>
          ))}
        </section>
        <section className="mt-6 rounded-[24px] bg-white p-6 md:p-8">
          <p className="section-label text-[#ee7640]">ADMINISTRATION STATUS</p>
          <h2 className="display-font mt-2 text-2xl font-black tracking-[-.06em]">GLOBAL ACCESS ENABLED</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-black/55">Your platform administrator role grants access across all gym locations and RLS-protected platform records. Dedicated management screens can be added here as their workflows are finalized.</p>
        </section>
      </div>
    </main>
  );
}
