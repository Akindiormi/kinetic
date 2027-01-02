import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const AWAY_DAYS = 14;

export default async function SlippingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: mine } = await supabase.from("role_assignments").select("role").eq("user_id", user.id);
  if (!mine?.some((r) => ["platform_admin", "owner", "management"].includes(r.role))) redirect("/app");

  const now = Date.now();
  const cutoff = new Date(now - AWAY_DAYS * 864e5).toISOString();

  // Read every page of results: a cut-off list would flag active members as missing.
  async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
    const rows: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await page(from, from + 999);
      if (error) throw new Error("Could not load members.");
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) return rows;
    }
  }

  const [members, recent] = await Promise.all([
    all((a, b) => supabase.from("role_assignments").select("user_id,location_id").eq("role", "member").not("location_id", "is", null).order("user_id").order("location_id").range(a, b)),
    all((a, b) => supabase.from("check_ins").select("id,user_id").gte("checked_in_at", cutoff).order("id").range(a, b)),
  ]);

  const active = new Set(recent.map((c) => c.user_id));
  const ids = [...new Set(members.map((m) => m.user_id))].filter((id) => !active.has(id));

  const people = await Promise.all(ids.slice(0, 50).map(async (id) => {
    const [{ data: profile }, { data: last }] = await Promise.all([
      supabase.from("profiles").select("full_name,created_at").eq("id", id).maybeSingle(),
      supabase.from("check_ins").select("checked_in_at").eq("user_id", id).order("checked_in_at", { ascending: false }).limit(1),
    ]);
    const visit = last?.[0]?.checked_in_at;
    const since = visit ?? profile?.created_at;
    return { id, name: profile?.full_name?.trim() || "Member", visited: Boolean(visit), days: since ? Math.floor((now - Date.parse(since)) / 864e5) : 0 };
  }));
  // Brand-new members who have not visited yet are left out until they have had the full period.
  const slipping = people.filter((p) => p.days >= AWAY_DAYS).sort((a, b) => b.days - a.days);

  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/app/management" className="inline-flex min-h-11 items-center text-sm font-bold">← Management</Link>
        <h1 className="mt-4 text-4xl tracking-tight">Who’s <strong>slipping.</strong></h1>
        <p className="mt-2 text-sm text-black/60">Members with no check-in for {AWAY_DAYS} days or more.</p>
        {ids.length > 50 && <p className="mt-2 text-sm font-bold">Only the first 50 of {ids.length} members without a recent visit were checked.</p>}
        {slipping.length === 0 && <p className="mt-6 rounded-[24px] bg-white p-6 text-sm">No one to follow up right now.</p>}
        {slipping.map((p) => {
          const message = `Hi ${p.name === "Member" ? "there" : p.name.split(" ")[0]}, we miss you at the gym. Is there anything we can help with? Come in whenever you’re ready.`;
          return (
            <article key={p.id} className="mt-4 rounded-[24px] bg-white p-6">
              <p className="font-bold">{p.name}</p>
              <p className="mt-1 text-sm text-black/60">{p.visited ? `Last visit ${p.days} days ago` : `No visit yet, joined ${p.days} days ago`}</p>
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#161616] px-5 text-sm font-bold text-white">Message on WhatsApp</a>
            </article>
          );
        })}
      </div>
    </main>
  );
}
