"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Gym = { id: string; name: string; member: boolean };
type Shout = { name: string; message: string; happened: string };
type Rank = { name: string; visits: number; is_me: boolean };

export default function ShoutOutsPage() {
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [gym, setGym] = useState("");
  const [on, setOn] = useState(false);
  const [shouts, setShouts] = useState<Shout[]>([]);
  const [board, setBoard] = useState<Rank[]>([]);
  const [note, setNote] = useState("Loading…");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return window.location.assign("/login");
      const { data: roles } = await supabase.from("role_assignments").select("role,location_id").eq("user_id", user.id).not("location_id", "is", null);
      const ids = [...new Set((roles ?? []).map((r) => r.location_id))];
      if (!ids.length) return setNote("Join a gym to see its shout-outs.");
      const { data: locations } = await supabase.from("locations").select("id,name").in("id", ids).order("name");
      const list = (locations ?? []).map((l) => ({ ...l, member: Boolean(roles?.some((r) => r.location_id === l.id && r.role === "member")) }));
      setGyms(list);
      setGym(list[0]?.id ?? "");
    });
  }, []);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [setting, feed, ranks] = await Promise.all([
      supabase.from("community_visibility").select("visible").eq("location_id", gym).maybeSingle(),
      supabase.rpc("gym_shout_outs", { target: gym }),
      supabase.rpc("gym_leaderboard", { target: gym }),
    ]);
    setOn(Boolean(setting.data?.visible));
    setShouts((feed.data ?? []) as Shout[]);
    setBoard((ranks.data ?? []) as Rank[]);
    setNote(feed.error || ranks.error || setting.error ? "Could not load. Please try again." : "");
  }, [gym]);

  useEffect(() => {
    if (!gym) return;
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [gym, load]);

  async function toggle(visible: boolean) {
    setOn(visible);
    const { error } = await createClient().from("community_visibility").upsert({ location_id: gym, visible }, { onConflict: "user_id,location_id" });
    if (error) { setOn(!visible); return setNote("Your choice was not saved. Please try again."); }
    await load();
  }

  const card = "mt-4 rounded-[24px] bg-white p-6";
  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/app/today" className="inline-flex min-h-11 items-center text-sm font-bold">← Today</Link>
        <h1 className="mt-4 text-4xl tracking-tight">Gym <strong>shout-outs.</strong></h1>
        {gyms.length > 1 && (
          <select aria-label="Gym" value={gym} onChange={(e) => setGym(e.target.value)} className="mt-4 h-12 w-full rounded-xl border border-black/10 bg-white px-3 text-base">
            {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        {note && <p role="status" className={`${card} text-sm`}>{note}</p>}
        {gyms.find((g) => g.id === gym)?.member && (
          <label className={`${card} flex items-start gap-3`}>
            <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} className="mt-1 size-6 accent-[#ee7640]" />
            <span><strong className="block text-sm">Show me at my gym</strong><span className="text-xs text-black/60">Your first name, visits, streaks and new weight records. Off hides you.</span></span>
          </label>
        )}
        {gym && (
          <>
            <h2 className="display-font mt-8 text-xl">This week</h2>
            <div className={card}>
              {shouts.length === 0 && <p className="text-sm text-black/60">No shout-outs yet.</p>}
              {shouts.map((s, i) => <p key={i} className="py-2 text-sm"><strong>{s.name}</strong> · {s.message}</p>)}
            </div>
            <h2 className="display-font mt-8 text-xl">Visits this month</h2>
            <ol className={card}>
              {board.length === 0 && <li className="text-sm text-black/60">No one on the board yet.</li>}
              {board.map((r, i) => <li key={i} className={`flex justify-between py-2 text-sm ${r.is_me ? "font-bold" : ""}`}><span>{i + 1}. {r.name}{r.is_me ? " (you)" : ""}</span><span className="tabular-nums">{r.visits}</span></li>)}
            </ol>
          </>
        )}
      </div>
    </main>
  );
}
