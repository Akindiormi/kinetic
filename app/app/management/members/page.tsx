import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Search, Users, UserRound, CreditCard } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

type SearchParams = Promise<{ location?: string; q?: string; status?: string }>;

export default async function MemberDirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app/staff");

  const params = await searchParams;
  const supabase = await createClient();
  const { data: locations } = await supabase.from("locations").select("id,name").eq("is_active", true).order("name");
  const selectedLocation = locations?.some((location) => location.id === params.location)
    ? params.location!
    : locations?.[0]?.id;

  let members: Array<{
    id: string;
    full_name: string | null;
    phone: string | null;
    created_at: string;
    membershipStatus: string;
    membershipEndsAt: string | null;
  }> = [];

  if (selectedLocation) {
    const { data: assignments, error: assignmentsError } = await supabase
      .from("role_assignments")
      .select("user_id")
      .eq("location_id", selectedLocation)
      .eq("role", "member");

    if (!assignmentsError) {
      const ids = [...new Set((assignments ?? []).map((item) => item.user_id))];
      const [profilesResult, membershipsResult] = await Promise.all([
        ids.length
          ? supabase.from("profiles").select("id,full_name,phone,created_at").in("id", ids).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        ids.length
          ? supabase.from("memberships").select("user_id,status,ends_at,created_at").eq("location_id", selectedLocation).in("user_id", ids).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);
      const latestMembership = new Map<string, { status: string; ends_at: string | null }>();
      for (const membership of membershipsResult.data ?? []) {
        if (!latestMembership.has(membership.user_id)) {
          latestMembership.set(membership.user_id, { status: membership.status, ends_at: membership.ends_at });
        }
      }
      members = (profilesResult.data ?? []).map((profile) => ({
        ...profile,
        membershipStatus: latestMembership.get(profile.id)?.status ?? "no membership",
        membershipEndsAt: latestMembership.get(profile.id)?.ends_at ?? null,
      }));
    }
  }

  const query = (params.q ?? "").trim().toLocaleLowerCase();
  const status = params.status ?? "all";
  const filteredMembers = members.filter((member) => {
    const matchesQuery = !query || [member.full_name, member.phone].some((value) => value?.toLocaleLowerCase().includes(query));
    const matchesStatus = status === "all" || member.membershipStatus === status;
    return matchesQuery && matchesStatus;
  });
  const statusClass = (value: string) => value === "active"
    ? "bg-green-50 text-green-700"
    : value === "paused" || value === "pending"
      ? "bg-amber-50 text-amber-700"
      : "bg-black/5 text-black/50";

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl">
        <div className="container-wide flex h-[72px] items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <span className="section-label text-black/45">MEMBER MANAGEMENT</span>
        </div>
      </header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app/management" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MANAGEMENT HOME</Link>
        <section className="mt-7 rounded-[28px] bg-[#161616] p-7 text-white md:p-9">
          <p className="section-label text-[#ee7640]">YOUR COMMUNITY</p>
          <h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-5xl">MEMBER<br/>DIRECTORY<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Find members, review their membership status and keep gym operations organised by location.</p>
        </section>
        <section className="mt-7 rounded-[24px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-7">
          <form method="get" className="grid gap-3 md:grid-cols-[1fr_1.4fr_auto]">
            <label className="text-xs font-bold">GYM LOCATION
              <select name="location" defaultValue={selectedLocation ?? ""} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm">
                {(locations ?? []).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold">SEARCH MEMBERS
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-black/10 bg-[#faf9f7] px-3"><Search size={16} className="text-black/35"/><input name="q" defaultValue={params.q ?? ""} placeholder="Name or phone number" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"/></div>
            </label>
            <label className="text-xs font-bold">MEMBERSHIP STATUS
              <select name="status" defaultValue={status} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-3 py-3 text-sm">
                <option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="paused">Paused</option><option value="past_due">Past due</option><option value="cancelled">Cancelled</option><option value="expired">Expired</option><option value="no membership">No membership</option>
              </select>
            </label>
            <button className="orange-button pill self-end px-6 py-3 text-xs font-bold md:col-span-3">FILTER MEMBERS</button>
          </form>
        </section>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div><p className="section-label text-[#ee7640]">MEMBER RECORDS</p><h2 className="display-font mt-1 text-2xl font-black">{filteredMembers.length.toLocaleString("en-US")} MEMBERS</h2></div>
          <span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-black/55">{locations?.find((location) => location.id === selectedLocation)?.name ?? "No location selected"}</span>
        </div>
        {!selectedLocation ? (
          <div className="mt-5 rounded-2xl bg-white p-8 text-sm text-black/55">Create an active gym location before managing members.</div>
        ) : filteredMembers.length ? (
          <div className="mt-5 overflow-hidden rounded-[22px] bg-white">
            <div className="hidden grid-cols-[1.5fr_1fr_1fr] gap-4 border-b border-black/10 px-6 py-4 text-[10px] font-bold tracking-wider text-black/40 md:grid"><span>MEMBER</span><span>PHONE</span><span>MEMBERSHIP</span></div>
            {filteredMembers.map((member) => (
              <article key={member.id} className="grid gap-3 border-b border-black/5 px-5 py-5 last:border-0 md:grid-cols-[1.5fr_1fr_1fr] md:items-center md:gap-4 md:px-6">
                <Link href={`/app/management/members/${member.id}?location=${selectedLocation}`} className="flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#ee7640]"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f3f2ef]"><UserRound size={18}/></span><div><p className="font-bold hover:text-[#ee7640]">{member.full_name || "Unnamed member"}</p><p className="mt-1 text-xs text-black/40">Joined {new Date(member.created_at).toLocaleDateString("en-US")} · View profile</p></div></Link>
                <p className="text-sm text-black/55">{member.phone || "No phone added"}</p>
                <div><span className={`inline-flex rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${statusClass(member.membershipStatus)}`}>{member.membershipStatus.replaceAll("_", " ")}</span>{member.membershipEndsAt && <p className="mt-1 text-xs text-black/40">Ends {new Date(member.membershipEndsAt).toLocaleDateString("en-US")}</p>}</div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-[22px] border border-black/[0.04] bg-white p-9 shadow-[0_8px_28px_rgba(22,22,22,.035)] text-center"><Users className="mx-auto text-[#ee7640]" size={28}/><h3 className="mt-4 font-bold">No matching members</h3><p className="mt-2 text-sm text-black/45">Try another search or check whether members have been assigned to this location.</p></div>
        )}
        <p className="mt-5 flex items-center gap-2 text-xs text-black/40"><CreditCard size={14}/> This first release is read-only. Membership changes and member invitations will be added as separately permissioned workflows.</p>
      </div>
    </main>
  );
}
