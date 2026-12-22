import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarPlus, Plus, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { createClassAction, createSessionAction, assignSessionCoachAction, updateClassDetailsAction } from "./actions";

type ClassRow = {
  id: string;
  title: string;
  description: string | null;
  capacity: number | null;
  is_active: boolean;
  locations: { name: string } | null;
};

export default async function ClassManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management"])) redirect("/app");
  const supabase = await createClient();
  const [{ data: locations }, { data: classRows }, { data: sessions }] = await Promise.all([
    supabase.from("locations").select("id,name,timezone").eq("is_active", true).order("name"),
    supabase.from("classes").select("id,title,description,capacity,is_active,locations(name)").order("title"),
    supabase.from("class_sessions").select("id,class_id,starts_at,ends_at,status,capacity_override,coach_id,classes(title,location_id,locations(name))").gte("starts_at", new Date().toISOString()).order("starts_at").limit(30),
  ]);
  const classes = (classRows ?? []) as unknown as ClassRow[];
  const sessionRows = (sessions ?? []) as Array<{id:string;class_id:string;starts_at:string;ends_at:string;status:string;capacity_override:number|null;coach_id:string|null;classes:{title:string;location_id:string|null;locations:{name:string}[] }[]|null}>;
  const locationIds = [...new Set(sessionRows.map((s) => s.classes?.[0]?.location_id).filter((id): id is string => Boolean(id)))];
  const trainerResults = await Promise.all(locationIds.map(async (locationId) => ({ locationId, result: await supabase.rpc("list_location_trainers", { p_location_id: locationId }) })));
  const trainersByLocation = Object.fromEntries(trainerResults.map(({locationId,result}) => [locationId, (result.data ?? []) as Array<{user_id:string;full_name:string}>]));
  const params = await searchParams;
  const resultMessages: Record<string, string> = {
    "class-created": "Class type created.",
    "class-updated": "Class details and public visibility updated.",
    "session-created": "Session scheduled.",
    "coach-assigned": "Trainer assignment updated.",
    "coach-error": "Trainer could not be assigned. Confirm the user has a trainer role at this location and apply the trainer-assignment migration.",
    invalid: "Check the details. Sessions must end after they start and be scheduled in the future.",
    error: "The class could not be created. Check your location access.",
    "session-error": "The session could not be scheduled. Check the selected class and your access.",
  };

  return (
    <main className="min-h-screen bg-[#f3f2ef]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl">
        <div className="container-wide flex h-[72px] items-center justify-between">
          <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
          <span className="section-label rounded-full bg-[#161616] px-4 py-2 text-white">OWNER WORKSPACE</span>
        </div>
      </header>
      <div className="container-wide py-9 md:py-12">
        <Link href="/app/management" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MANAGEMENT</Link>
        <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10">
          <p className="section-label text-[#ee7640]">SCHEDULE CONTROL</p>
          <h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">CLASSES<br/>AND SESSIONS<span className="text-[#ee7640]">.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Create the class types your gym offers, then publish upcoming sessions. Capacity can be set per class or overridden for an individual session.</p>
        </section>
        {params.result && resultMessages[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{resultMessages[params.result]}</p>}
        <div className="mt-6"><Link href="/app/management/classes/policies" className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-5 py-3 text-xs font-bold">MANAGE BOOKING POLICIES <ArrowLeft size={14}/></Link></div>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8">
            <div className="flex items-center gap-3"><Plus className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">CLASS LIBRARY</p><h2 className="display-font mt-1 text-2xl font-black">CREATE A CLASS</h2></div></div>
            <form action={createClassAction} className="mt-6 grid gap-4">
              <label className="text-xs font-bold">LOCATION<select name="location_id" required className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm">{(locations ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
              <label className="text-xs font-bold">CLASS NAME<input name="title" required maxLength={100} placeholder="Strength and conditioning" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <label className="text-xs font-bold">DESCRIPTION<textarea name="description" rows={3} maxLength={1000} placeholder="What should members know about this class?" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <label className="text-xs font-bold">DEFAULT CAPACITY <span className="font-normal text-black/40">(OPTIONAL)</span><input name="capacity" type="number" min="1" max="500" placeholder="Leave blank for no set limit" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <button disabled={!locations?.length} className="orange-button pill inline-flex items-center justify-center gap-2 px-5 py-4 text-xs font-extrabold disabled:opacity-40">CREATE CLASS <Plus size={15}/></button>
              {!locations?.length && <p className="text-xs text-amber-700">Create an active gym location before adding classes.</p>}
            </form>
            <div className="mt-8 border-t border-black/10 pt-6">
              <h3 className="text-sm font-bold">CLASS TYPES</h3>
              <div className="mt-3 space-y-2">
                {classes.length ? classes.map((item) => <div key={item.id} className="rounded-2xl bg-[#f7f6f3] p-4"><p className="mb-2 text-xs text-black/45">{item.locations?.name ?? "Location not set"}</p><form action={updateClassDetailsAction} className="grid gap-3"><input type="hidden" name="class_id" value={item.id}/><label className="text-xs font-bold">CLASS NAME<input name="title" required maxLength={100} defaultValue={item.title} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3 text-sm"/></label><label className="text-xs font-bold">PUBLIC DESCRIPTION<textarea name="description" rows={2} maxLength={1000} defaultValue={item.description ?? ""} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3 text-sm"/></label><div className="flex flex-wrap items-center gap-3"><label className="text-xs font-bold">CAPACITY<input name="capacity" type="number" min="1" max="500" defaultValue={item.capacity ?? ""} className="mt-1 block w-24 rounded-xl border border-black/10 bg-white p-2 text-sm"/></label><label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" name="is_active" defaultChecked={item.is_active}/> PUBLICLY VISIBLE</label><button className="ml-auto rounded-full bg-[#161616] px-4 py-2.5 text-xs font-bold text-white">SAVE</button></div></form></div>) : <p className="text-sm text-black/45">No classes have been created yet.</p>}
              </div>
            </div>
          </section>
          <section className="rounded-[26px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8">
            <div className="flex items-center gap-3"><CalendarPlus className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">PUBLISH THE SCHEDULE</p><h2 className="display-font mt-1 text-2xl font-black">SCHEDULE SESSION</h2></div></div>
            <form action={createSessionAction} className="mt-6 grid gap-4">
              <label className="text-xs font-bold">CLASS TYPE<select name="class_id" required className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm">{classes.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
              <label className="text-xs font-bold">START DATE AND TIME (UTC)<input name="starts_at" type="datetime-local" required className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <label className="text-xs font-bold">END DATE AND TIME (UTC)<input name="ends_at" type="datetime-local" required className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <label className="text-xs font-bold">CAPACITY OVERRIDE <span className="font-normal text-black/40">(OPTIONAL)</span><input name="capacity_override" type="number" min="1" max="500" placeholder="Use class default" className="mt-2 w-full rounded-2xl border border-black/15 bg-[#faf9f7] px-4 py-3.5 text-sm"/></label>
              <p className="text-xs leading-5 text-black/45">Enter session times in UTC for now. Location-timezone conversion is still pending. Assignments are restricted to trainers authorized for the class location.</p>
              <button disabled={!classes.length} className="orange-button pill inline-flex items-center justify-center gap-2 px-5 py-4 text-xs font-extrabold disabled:opacity-40">PUBLISH SESSION <CalendarPlus size={15}/></button>
              {!classes.length && <p className="text-xs text-amber-700">Create a class type first.</p>}
            </form>
            <div className="mt-8 border-t border-black/10 pt-6">
              <h3 className="text-sm font-bold">UPCOMING SESSIONS</h3>
              <div className="mt-3 space-y-2">
                {sessionRows.length ? sessionRows.map((s) => {
                  const locationId = s.classes?.[0]?.location_id ?? "";
                  const trainers = locationId ? trainersByLocation[locationId] ?? [] : [];
                  return <div key={s.id} className="rounded-2xl bg-[#f7f6f3] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-bold">{s.classes?.[0]?.title ?? "Class"}</p><p className="mt-1 text-xs text-black/45">{new Date(s.starts_at).toLocaleString("en-US", {dateStyle:"medium",timeStyle:"short"})} · {s.classes?.[0]?.locations?.[0]?.name ?? "Location not set"}</p></div><span className="text-xs text-black/45">{s.status}</span></div>
                    <form action={assignSessionCoachAction} className="mt-4 flex flex-wrap items-center gap-2"><input type="hidden" name="session_id" value={s.id}/><select name="coach_id" defaultValue={s.coach_id ?? ""} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-xs"><option value="">No trainer assigned</option>{trainers.map((trainer) => <option key={trainer.user_id} value={trainer.user_id}>{trainer.full_name}</option>)}</select><button disabled={!trainers.length && !s.coach_id} className="rounded-full bg-[#161616] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">SAVE TRAINER</button></form>
                    {!trainers.length && <p className="mt-2 text-[11px] text-black/40">No trainers assigned to this location yet.</p>}
                  </div>;
                }) : <p className="text-sm text-black/45">No upcoming sessions have been published.</p>}
              </div>
            </div>
          </section>
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs text-black/45"><Clock3 size={14}/> Online booking remains disabled until the gym owner enables the class booking policy.</p>
      </div>
    </main>
  );
}
