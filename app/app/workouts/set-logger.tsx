"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type SetRow = { id: string; performed_on: string; set_number: number; weight_kg: number; reps: number };
const today = () => new Date().toLocaleDateString("en-CA");
const label = (s: SetRow) => `${Number(s.weight_kg)} kg × ${s.reps}`;
// Heavier wins; at the same weight, more reps wins.
const beats = (a: SetRow, b: SetRow) => Number(a.weight_kg) > Number(b.weight_kg) || (Number(a.weight_kg) === Number(b.weight_kg) && a.reps > b.reps);
const bestOf = (list: SetRow[]) => list.reduce<SetRow | undefined>((best, s) => (!best || beats(s, best) ? s : best), undefined);

export function SetLogger({ exerciseId }: { exerciseId: string }) {
  const [rows, setRows] = useState<SetRow[]>([]);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [rest, setRest] = useState(60);
  const [endsAt, setEndsAt] = useState(0);
  const [left, setLeft] = useState(0);

  const load = useCallback(async () => {
    const { data, error: failed } = await createClient().from("workout_set_logs")
      .select("id,performed_on,set_number,weight_kg,reps").eq("exercise_id", exerciseId)
      .order("performed_on", { ascending: false }).order("set_number").limit(1000);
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

  useEffect(() => {
    createClient().from("workout_exercises").select("rest_seconds").eq("id", exerciseId).maybeSingle()
      .then(({ data }) => { if (data?.rest_seconds != null) setRest(data.rest_seconds); });
  }, [exerciseId]);

  // Count from the end time, so the timer stays right after the phone sleeps.
  useEffect(() => {
    if (!endsAt) return;
    const tick = setInterval(() => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 250);
    return () => clearInterval(tick);
  }, [endsAt]);

  function startRest(seconds: number) {
    setLeft(seconds);
    setEndsAt(seconds > 0 ? Date.now() + seconds * 1000 : 0);
  }

  const todays = rows.filter((s) => s.performed_on === today());
  const earlier = rows.filter((s) => s.performed_on !== today());
  const last = earlier.filter((s) => s.performed_on === earlier[0]?.performed_on);

  const best = bestOf(rows);
  const todayBest = bestOf(todays);
  const oldBest = bestOf(earlier);
  const isRecord = todayBest && oldBest && beats(todayBest, oldBest);

  const days = [...new Set(rows.map((s) => s.performed_on))].slice(0, 10).reverse();
  const weighted = rows.some((s) => Number(s.weight_kg) > 0);
  const values = days.map((d) => { const s = bestOf(rows.filter((r) => r.performed_on === d))!; return weighted ? Number(s.weight_kg) : s.reps; });
  const top = Math.max(1, ...values);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const { error: failed } = await createClient().from("workout_set_logs").insert({
      exercise_id: exerciseId, performed_on: today(), weight_kg: Number(weight || 0), reps: Number(reps),
      set_number: Math.max(0, ...todays.map((s) => s.set_number)) + 1,
    });
    if (failed) { setBusy(false); return setError("Set not saved. Please try again."); }
    startRest(rest);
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
      {best && <p className="mt-1 text-xs font-bold">Best: {label(best)}</p>}
      {isRecord && <p role="status" className="mt-2 inline-block rounded-full bg-[#ee7640] px-3 py-1 text-xs font-bold text-[#161616]">New record!</p>}
      {days.length > 1 && (
        <figure className="mt-3">
          <figcaption className="text-xs text-black/60">Best {weighted ? "weight (kg)" : "reps"} per day</figcaption>
          <div className="mt-2 flex h-28 items-end gap-1">
            {values.map((v, i) => (
              <div key={days[i]} className="flex h-full min-w-0 max-w-12 flex-1 flex-col justify-end text-center text-xs">
                <span>{v}</span>
                <span className={`mt-1 block rounded-t-md ${i === values.length - 1 ? "bg-[#ee7640]" : "bg-[#161616]"}`} style={{ height: `${Math.max(4, (v / top) * 70)}%` }} />
                <span className="mt-1 text-black/60">{Number(days[i].slice(8))}/{Number(days[i].slice(5, 7))}</span>
              </div>
            ))}
          </div>
        </figure>
      )}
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
      {endsAt > 0 && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#161616] p-3 text-white">
          <p role="status" className="flex-1 text-sm font-bold">{left > 0 ? <>Rest <span className="text-2xl tabular-nums text-[#ee7640]">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></> : "Rest over. Next set!"}</p>
          {left > 0 && <button type="button" onClick={() => startRest(left + 15)} className="rounded-full bg-white/10 px-4 text-xs font-bold">+15s</button>}
          <button type="button" onClick={() => startRest(0)} className="rounded-full bg-white/10 px-4 text-xs font-bold">{left > 0 ? "Skip" : "Close"}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
