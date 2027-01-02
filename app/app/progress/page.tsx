"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Row = { id: string; measured_on: string; weight_kg: number | null; waist_cm: number | null };
const field = "mt-2 h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 text-base font-normal";
const nice = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Chart({ title, unit, rows, pick }: { title: string; unit: string; rows: Row[]; pick: (r: Row) => number | null }) {
  const points = rows.filter((r) => pick(r) !== null).slice(-30);
  if (points.length < 2) return null;
  const values = points.map((r) => Number(pick(r)));
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  const line = values.map((v, i) => `${(i / (values.length - 1)) * 300 + 5},${85 - ((v - low) / span) * 70}`).join(" ");
  return (
    <figure className="mt-4 rounded-[24px] bg-white p-6">
      <figcaption className="text-xs font-bold">{title}</figcaption>
      <p className="display-font mt-1 text-2xl">{values.at(-1)} {unit}</p>
      <svg viewBox="0 0 310 100" role="img" aria-label={`${title}: from ${values[0]} to ${values.at(-1)} ${unit}`} className="mt-3 w-full">
        <polyline points={line} fill="none" stroke="#ee7640" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="flex justify-between text-xs text-black/60"><span>{nice(points[0].measured_on)}</span><span>{nice(points.at(-1)!.measured_on)}</span></p>
    </figure>
  );
}

export default function ProgressPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState("Loading…");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return window.location.assign("/login");
    const { data, error } = await supabase.from("body_measurements").select("id,measured_on,weight_kg,waist_cm").order("measured_on", { ascending: false }).limit(365);
    setRows(((data ?? []) as Row[]).reverse());
    setNote(error ? "Could not load your progress." : "");
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const measured_on = String(data.get("date"));
    const weight = String(data.get("weight")), waist = String(data.get("waist"));
    if (!weight && !waist) return setNote("Enter a weight or a waist size.");
    setBusy(true);
    // Only send what was typed, so a second entry on the same day does not wipe the first.
    const { error } = await createClient().from("body_measurements").upsert(
      { measured_on, ...(weight && { weight_kg: Number(weight) }), ...(waist && { waist_cm: Number(waist) }) },
      { onConflict: "user_id,measured_on" },
    );
    if (error) setNote("Not saved. Check the numbers and try again.");
    else { form.reset(); await load(); }
    setBusy(false);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this entry?")) return;
    const { error } = await createClient().from("body_measurements").delete().eq("id", id);
    if (error) return setNote("Could not delete that entry.");
    await load();
  }

  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/app/today" className="inline-flex min-h-11 items-center text-sm font-bold">← Today</Link>
        <h1 className="mt-4 text-4xl tracking-tight">My <strong>progress.</strong></h1>
        <p className="mt-2 text-sm text-black/60">Private to you. Coaches and gym owners cannot see this in the app.</p>
        {note && <p role="status" className="mt-4 rounded-[24px] bg-white p-4 text-sm font-bold">{note}</p>}
        <form onSubmit={save} className="mt-4 rounded-[24px] bg-white p-6">
          <label className="block text-sm font-bold">Date<input name="date" type="date" required defaultValue={new Date().toLocaleDateString("en-CA")} max={new Date().toLocaleDateString("en-CA")} className={field} /></label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-sm font-bold">Weight (kg)<input name="weight" type="number" inputMode="decimal" step="0.1" min="20" max="400" className={field} /></label>
            <label className="text-sm font-bold">Waist (cm)<input name="waist" type="number" inputMode="decimal" step="0.1" min="30" max="300" className={field} /></label>
          </div>
          <button disabled={busy} className="mt-4 w-full rounded-full bg-[#161616] text-sm font-bold text-white disabled:opacity-50">Save</button>
        </form>
        <Chart title="Weight" unit="kg" rows={rows} pick={(r) => r.weight_kg} />
        <Chart title="Waist" unit="cm" rows={rows} pick={(r) => r.waist_cm} />
        {rows.length > 0 && (
          <ul className="mt-4 rounded-[24px] bg-white px-6 py-2">
            {[...rows].reverse().map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span><strong className="block">{nice(r.measured_on)}</strong>{[r.weight_kg !== null && `${r.weight_kg} kg`, r.waist_cm !== null && `${r.waist_cm} cm waist`].filter(Boolean).join(" · ")}</span>
                <button type="button" onClick={() => remove(r.id)} className="px-2 text-xs font-bold underline">Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
