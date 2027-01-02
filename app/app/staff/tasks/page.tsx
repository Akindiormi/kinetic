import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";
import { createStaffTaskAction, updateStaffTaskStatusAction, assignStaffTaskAction } from "./actions";

type TaskRow = {
  id: string;
  location_id: string;
  assigned_to: string | null;
  title: string;
  description: string | null;
  status: "new" | "in_progress" | "awaiting_someone" | "completed";
  created_at: string;
  due_at: string | null;
  locations: { name: string } | null;
};

const states = [
  { value: "new", label: "NEW" },
  { value: "in_progress", label: "IN PROGRESS" },
  { value: "awaiting_someone", label: "AWAITING SOMEONE" },
  { value: "completed", label: "COMPLETED" },
] as const;

export default async function StaffTasksPage({ searchParams }: { searchParams: Promise<{result?:string}> }) {
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner", "management", "reception", "staff"])) redirect("/app");
  const supabase = await createClient();
  const [{data: tasks}, {data: locations}, params] = await Promise.all([
    supabase.from("staff_tasks").select("id,location_id,assigned_to,title,description,status,created_at,due_at,locations(name)").order("created_at", {ascending:false}).limit(100),
    supabase.from("locations").select("id,name").eq("is_active",true).order("name"),
    searchParams,
  ]);
  const rows = (tasks ?? []) as unknown as TaskRow[];
  const canAssign = hasAnyRole(roles, ["owner","management"]);
  const staffByLocation: Record<string, Array<{user_id:string;full_name:string;role:string}>> = canAssign ? Object.fromEntries(await Promise.all([...new Set(rows.map(row=>row.location_id))].map(async locationId=>{const {data}=await supabase.rpc("list_location_staff",{p_location_id:locationId});return [locationId,(data??[]) as Array<{user_id:string;full_name:string;role:string}>]}))) : {};
  const canCreate = hasAnyRole(roles, ["owner","management"]);
  const notices:Record<string,string> = {
    created:"Task added to the staff board.",
    updated:"Task status updated.",
    invalid:"Check the task details and try again.",
    error:"We could not create that task. Check your location access.",
    "update-error":"We could not update that task. Check your access to its location.",
    assigned:"Task assignment and due date saved.",
    "assign-error":"Could not assign the task. Check the selected staff member and due date.",
  };
  const grouped = states.map((state) => ({...state, tasks:rows.filter((task) => task.status === state.value)}));
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f7]/90 backdrop-blur-xl"><div className="container-wide flex h-[72px] items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">STAFF WORKSPACE</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app/staff" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> STAFF HOME</Link>
      <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">TEAM OPERATIONS</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">STAFF TASKS<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">A shared board for handovers and operational follow-through. Update a task as work progresses so the team can see its current state.</p></section>
      {params.result && notices[params.result] && <p role="status" className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
      {canCreate && <section className="mt-7 rounded-[24px] border border-black/[0.04] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.035)] md:p-8"><div className="flex items-center gap-3"><ClipboardList className="text-[#ee7640]"/><div><p className="section-label text-[#ee7640]">MANAGEMENT</p><h2 className="display-font text-2xl font-black">CREATE A TASK</h2></div></div><form action={createStaffTaskAction} className="mt-5 grid gap-4 md:grid-cols-2"><label className="text-xs font-bold">LOCATION<select name="location_id" required className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm">{(locations ?? []).map((location)=><option key={location.id} value={location.id}>{location.name}</option>)}</select></label><label className="text-xs font-bold">TASK TITLE<input name="title" required maxLength={120} placeholder="e.g. Prepare studio for evening class" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label><label className="text-xs font-bold md:col-span-2">DETAILS <span className="font-normal text-black/40">(OPTIONAL)</span><textarea name="description" maxLength={1000} rows={3} placeholder="Add the handover notes or context the team needs." className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label><button disabled={!locations?.length} className="orange-button pill px-5 py-3 text-xs font-extrabold md:col-span-2 disabled:opacity-40">ADD TO TASK BOARD</button></form></section>}
      <section className="mt-8"><div className="mb-5 flex items-end justify-between"><div><p className="section-label text-[#ee7640]">WORK IN PROGRESS</p><h2 className="display-font mt-2 text-2xl font-black">TEAM BOARD</h2></div><span className="text-xs text-black/40">{rows.length} tasks</span></div>
        <div className="grid gap-4 lg:grid-cols-2">{grouped.map((group)=><section key={group.value} className="rounded-[24px] border border-black/[0.04] bg-white p-5 shadow-[0_8px_28px_rgba(22,22,22,.035)]"><div className="flex items-center justify-between"><h3 className="text-xs font-extrabold tracking-wider">{group.label}</h3><span className="rounded-full bg-[#f3f2ef] px-3 py-1 text-xs font-bold">{group.tasks.length}</span></div><div className="mt-4 space-y-3">{group.tasks.length ? group.tasks.map((task)=><article key={task.id} className="rounded-2xl bg-[#f7f6f3] p-4"><p className="text-xs font-bold text-[#ee7640]">{task.locations?.name ?? "GYM LOCATION"}</p><h4 className="mt-2 text-sm font-bold">{task.title}</h4>{task.description && <p className="mt-2 text-xs leading-5 text-black/55">{task.description}</p>}<p className="mt-2 text-[11px] text-black/35">Added {new Date(task.created_at).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</p>{task.due_at&&<p className="mt-1 text-[11px] font-bold text-black/50">Due {new Date(task.due_at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</p>}{canAssign&&<form action={assignStaffTaskAction} className="mt-3 grid gap-2 rounded-xl bg-white p-3"><input type="hidden" name="task_id" value={task.id}/><label className="text-[10px] font-bold">ASSIGN TO<select name="assigned_to" defaultValue={task.assigned_to??""} className="mt-1 w-full rounded-lg border border-black/10 p-2 text-xs"><option value="">Unassigned</option>{(staffByLocation[task.location_id]??[]).map(person=><option key={person.user_id} value={person.user_id}>{person.full_name} · {person.role}</option>)}</select></label><label className="text-[10px] font-bold">DUE DATE<input name="due_at" type="datetime-local" defaultValue={task.due_at?new Date(task.due_at).toISOString().slice(0,16):""} className="mt-1 w-full rounded-lg border border-black/10 p-2 text-xs"/></label><button className="rounded-full bg-[#161616] px-3 py-2 text-[10px] font-bold text-white">SAVE ASSIGNMENT</button></form>}<div className="mt-3 flex flex-wrap gap-2">{states.filter((state)=>state.value!==task.status).map((state)=><form key={state.value} action={updateStaffTaskStatusAction}><input type="hidden" name="task_id" value={task.id}/><input type="hidden" name="status" value={state.value}/><button className="rounded-full border border-black/10 bg-white px-3 py-2 text-[10px] font-bold">{state.label}</button></form>)}</div></article>) : <p className="rounded-xl bg-[#f7f6f3] p-4 text-xs text-black/40">Nothing in this column.</p>}</div></section>)}</div>
      </section>
    </div>
  </main>;
}
