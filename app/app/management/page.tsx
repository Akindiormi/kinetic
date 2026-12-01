import { redirect } from "next/navigation";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { ArrowLeft, Settings2, ShieldCheck, ChartNoAxesCombined, MapPin, Plus } from "lucide-react";

export async function createLocationAction(formData: FormData) {
  "use server";

  const name = String(formData.get("name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "America/New_York").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  if (!name) redirect("/app/management?setup=missing-name");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_owner_location", {
    p_name: name,
    p_timezone: timezone,
    p_phone: phone || null,
  });

  if (error) redirect("/app/management?setup=error");
  revalidatePath("/app/management");
  redirect("/app/management?setup=created");
}

export default async function ManagementHomePage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["management", "owner"])) redirect("/app/staff");

  const supabase = await createClient();
  const { data: locations } = await supabase
    .from("locations")
    .select("id, name, timezone, phone, is_active")
    .order("created_at", { ascending: true });
  const params = await searchParams;

  return (
    <main className="min-h-screen bg-[#faf9f7]">
      <header className="border-b border-black/10">
        <div className="container-wide flex h-20 items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <span className="section-label text-black/45">OWNER WORKSPACE</span>
        </div>
      </header>

      <div className="container-wide py-10 md:py-14">
        <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
        <p className="section-label mt-10 text-[#ee7640]">MANAGEMENT / OVERVIEW</p>
        <h1 className="display-font mt-4 text-5xl font-black tracking-[-.08em] md:text-6xl">RUN THE<br/>BIG PICTURE.</h1>
        <p className="mt-5 max-w-xl text-sm leading-7 text-black/55">Your owner workspace starts with the gym locations you manage. Operational tools will be enabled as the gym confirms its services, policies and staff permissions.</p>

        {params.setup === "created" && <p role="status" className="mt-6 rounded-2xl bg-green-50 p-4 text-sm text-green-800">Your gym location has been created and your owner access is linked to it.</p>}
        {params.setup === "error" && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">We could not create that location. Check the timezone and make sure the new owner-location migration has been applied in Supabase.</p>}
        {params.setup === "missing-name" && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">Enter a gym location name to continue.</p>}

        <section className="mt-10">
          <div className="flex items-center justify-between gap-4">
            <div><p className="section-label text-black/40">YOUR LOCATIONS</p><h2 className="display-font mt-2 text-2xl font-black tracking-[-.05em]">GYM LOCATIONS</h2></div>
            <span className="rounded-full bg-[#161616] px-4 py-2 text-xs font-bold text-white">{locations?.length ?? 0} LOCATIONS</span>
          </div>

          {locations && locations.length > 0 ? (
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {locations.map((location) => (
                <article key={location.id} className="rounded-[24px] bg-white p-6">
                  <div className="flex items-start justify-between gap-3"><MapPin className="text-[#ee7640]" size={22}/><span className={location.is_active ? "text-xs font-bold text-green-700" : "text-xs font-bold text-black/40"}>{location.is_active ? "ACTIVE" : "INACTIVE"}</span></div>
                  <h3 className="mt-5 text-lg font-bold">{location.name}</h3>
                  <p className="mt-2 text-sm text-black/50">{location.timezone}</p>
                  {location.phone && <p className="mt-1 text-sm text-black/50">{location.phone}</p>}
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-[24px] border border-dashed border-black/20 bg-white p-7 md:p-9">
              <MapPin className="text-[#ee7640]" size={26}/>
              <h3 className="display-font mt-5 text-2xl font-black tracking-[-.05em]">LET US SET UP YOUR FIRST LOCATION.</h3>
              <p className="mt-3 max-w-xl text-sm leading-6 text-black/55">Use the gym&apos;s real operating details. The timezone controls how class times, schedules and attendance are displayed.</p>
              <form action={createLocationAction} className="mt-7 grid gap-4 md:max-w-2xl">
                <label className="text-xs font-bold">GYM / LOCATION NAME
                  <input name="name" required maxLength={120} placeholder="Enter the gym&#39;s name" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]"/>
                </label>
                <label className="text-xs font-bold">TIMEZONE
                  <select name="timezone" defaultValue="America/New_York" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]">
                    <option value="America/New_York">Eastern Time — New York</option>
                    <option value="America/Chicago">Central Time — Chicago</option>
                    <option value="America/Denver">Mountain Time — Denver</option>
                    <option value="America/Los_Angeles">Pacific Time — Los Angeles</option>
                    <option value="America/Phoenix">Arizona — Phoenix</option>
                    <option value="America/Anchorage">Alaska — Anchorage</option>
                    <option value="Pacific/Honolulu">Hawaii — Honolulu</option>
                  </select>
                </label>
                <label className="text-xs font-bold">PHONE (OPTIONAL)
                  <input name="phone" type="tel" maxLength={30} placeholder="Gym contact number" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-4 text-sm outline-none focus:border-[#ee7640]"/>
                </label>
                <button className="orange-button pill mt-2 inline-flex items-center justify-center gap-2 px-6 py-4 text-sm font-bold"><Plus size={17}/> CREATE LOCATION</button>
              </form>
            </div>
          )}
        </section>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <article className="rounded-[24px] bg-white p-7"><ChartNoAxesCombined className="text-[#ee7640]"/><h2 className="mt-6 font-bold">Business overview</h2><p className="mt-2 text-sm leading-6 text-black/50">Membership, attendance, bookings and payment reporting.</p><span className="mt-5 inline-block text-xs font-bold text-black/35">NEXT PHASE</span></article>
          <article className="rounded-[24px] bg-white p-7"><ShieldCheck className="text-[#ee7640]"/><h2 className="mt-6 font-bold">Staff access</h2><p className="mt-2 text-sm leading-6 text-black/50">Role assignments and least-privilege access controls.</p><span className="mt-5 inline-block text-xs font-bold text-black/35">NEXT PHASE</span></article>
          <article className="rounded-[24px] bg-white p-7"><Settings2 className="text-[#ee7640]"/><h2 className="mt-6 font-bold">Gym settings</h2><p className="mt-2 text-sm leading-6 text-black/50">Owner-configurable policies, services and communication settings.</p><span className="mt-5 inline-block text-xs font-bold text-black/35">NEXT PHASE</span></article>
        </div>
        <p className="mt-8 text-xs text-black/35">Signed in as {user.email} · Access: {roles.join(", ")}</p>
      </div>
    </main>
  );
}
