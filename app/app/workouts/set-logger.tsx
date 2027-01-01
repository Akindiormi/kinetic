"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type SetRow = { id: string; performed_on: string; set_number: number; weight_kg: number; reps: number };
const today = () => new Date().toLocaleDateString("en-CA");
const label = (s: SetRow) => `${Number(s.weight_kg)} kg × ${s.reps}`;

export function SetLogger({ exerciseId }: { exerciseId: string }) {
  const [rows, setRows] = useState<SetRow[]>([]);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: failed } = await createClient().from("workout_set_logs")
      .select("id,performed_on,set_number,weight_kg,reps").eq("exercise_id", exerciseId)
      .order("performed_on", { ascending: false }).order("set_number").limit(100);
    setBusy(false);
    if (failed) return setError("Could not load your sets.");
    const all = (data ?? []) as SetRow[];
    setRows(all);
    const done = all.filter((s) => s.performed_on === today()).length;
    const before = all.filter((s) => s.performed_on !== today());
    const last = before.filter((s) => s.performed_on === before[0]?.performed_on);
    const hint = last[done] ?? (done ? all[done - 1] : last[0]);
    if (hint) { setWeight(String(Number(hint.weight_kg))); setReps(String(hint.reps)); }
  }, [exerciseId]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const todays = rows.filter((s) => s.performed_on === today());
  const earlier = rows.filter((s) => s.performed_on !== today());
  const last = earlier.filter((s) => s.performed_on === earlier[0]?.performed_on);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const { error: failed } = await createClient().from("workout_set_logs").insert({
      exercise_id: exerciseId, performed_on: today(), weight_kg: Number(weight || 0), reps: Number(reps),
      set_number: Math.max(0, ...todays.map((s) => s.set_number)) + 1,
    });
    if (failed) { setBusy(false); return setError("Set not saved. Please try again."); }
    await load();
  }

  async function remove(id: string) {
    const { error: failed } = await createClient().from("workout_set_logs").delete().eq("id", id);
    if (failed) return setError("Could not remove that set.");
    await load();
  }

  const input = "mt-1 h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 text-base";

  return (
    <div className="mt-3 border-t border-black/10 pt-3">
      {last.length > 0 && <p className="text-xs text-black/60">Last time: {last.map(label).join(", ")}</p>}
      {todays.map((s) => (
        <p key={s.id} className="mt-2 flex items-center justify-between text-sm font-bold">
          <span>Set {s.set_number}: {label(s)}</span>
          <button type="button" onClick={() => remove(s.id)} className="px-2 text-xs underline">Remove</button>
        </p>
      ))}
      <form onSubmit={save} className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <label className="text-xs font-bold">Weight (kg)<input className={input} type="number" inputMode="decimal" min="0" max="1000" step="0.25" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="0" /></label>
        <label className="text-xs font-bold">Reps<input className={input} type="number" inputMode="numeric" min="1" max="1000" required value={reps} onChange={(e) => setReps(e.target.value)} /></label>
        <button disabled={busy} className="h-12 rounded-full bg-[#161616] px-5 text-sm font-bold text-white disabled:opacity-50">Save</button>
      </form>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
