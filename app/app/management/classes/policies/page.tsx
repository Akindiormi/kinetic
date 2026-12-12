import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { saveClassBookingPolicyAction } from "./actions";

export default async function ClassBookingPoliciesPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner"])) redirect("/app/management");
  const supabase = await createClient();
  const [{ data: locations }, { data: policies }] = await Promise.all([
    supabase.from("locations").select("id,name").eq("is_active", true).order("name"),
    supabase.from("policy_settings").select("location_id,enabled,configuration").eq("policy_key", "class_booking"),
  ]);
  const params = await searchParams;
  const result = params.result;
  const notice = result === "saved" ? "Class booking policy saved." :
    result === "error" ? "We could not save these settings. Confirm your owner access and database migration." :
    result === "invalid" ? "Check the location and cancellation cutoff value." : null;

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label rounded-full bg-[#161616] px-4 py-2 text-white">OWNER WORKSPACE</span></div></header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app/management/classes" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> CLASS SCHEDULER</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">OWNER CONTROLS</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">BOOKING<br/>RULES<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Set the booking behaviour for each gym location. Online booking starts off disabled until you explicitly turn it on.</p></section>
        {notice && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notice}</p>}
        <div className="mt-7 grid gap-5">
          {(locations ?? []).map((location) => {
            const policy = (policies ?? []).find((p) => p.location_id === location.id);
            const config = (policy?.configuration ?? {}) as {waitlist_enabled?:boolean;require_approval?:boolean;cancellation_cutoff_hours?:number};
            return <section key={location.id} className="rounded-[26px] bg-white p-6 md:p-8">
              <div className="flex items-center gap-3"><Settings2 className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">LOCATION POLICY</p><h2 className="display-font mt-1 text-2xl font-black">{location.name}</h2></div></div>
              <form action={saveClassBookingPolicyAction} className="mt-6 grid gap-5">
                <input type="hidden" name="location_id" value={location.id}/>
                <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="enabled" defaultChecked={policy?.enabled ?? false} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Enable online class booking</strong><span className="mt-1 block text-xs leading-5 text-black/50">Members can request or confirm a place through the app.</span></span></label>
                <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="require_approval" defaultChecked={config.require_approval ?? false} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Require staff approval</strong><span className="mt-1 block text-xs leading-5 text-black/50">New bookings stay in requested status until staff confirms them. Capacity is reserved while awaiting approval.</span></span></label>
                <label className="flex items-start gap-3 rounded-2xl bg-[#f7f6f3] p-4"><input type="checkbox" name="waitlist_enabled" defaultChecked={config.waitlist_enabled ?? false} className="mt-1 h-4 w-4 accent-[#ee7640]"/><span><strong className="block text-sm">Enable waitlist when full</strong><span className="mt-1 block text-xs leading-5 text-black/50">Members can join a queue when all available places are taken.</span></span></label>
                <label className="text-xs font-bold">CANCELLATION CUTOFF (HOURS BEFORE SESSION)<input type="number" name="cancellation_cutoff_hours" min="0" max="720" step="1" defaultValue={config.cancellation_cutoff_hours ?? 0} className="mt-2 block w-full max-w-xs rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/><span className="mt-2 block max-w-xl text-xs font-normal leading-5 text-black/45">Saved for the member cancellation workflow. Zero means no advance cutoff is configured.</span></label>
                <button className="orange-button pill w-full px-5 py-4 text-xs font-extrabold sm:w-auto">SAVE LOCATION POLICY</button>
              </form>
            </section>;
          })}
          {!locations?.length && <p className="rounded-[24px] bg-white p-7 text-sm text-black/50">Create an active location before configuring booking policies.</p>}
        </div>
      </div>
    </main>
  );
}
