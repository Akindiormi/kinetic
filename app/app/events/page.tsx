"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Gym = { id: string; name: string; manage: boolean };
type Event = { id: string; title: string; details: string; place: string; starts_at: string; capacity: number; going: number; joined: boolean; names: string | null };

const field = "mt-2 h-12 w-full rounded-xl border border-black/10 bg-white px-3 text-base font-normal";
const dark = "mt-4 rounded-full bg-[#161616] px-6 text-sm font-bold text-white disabled:opacity-50";

export default function EventsPage() {
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [gym, setGym] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [note, setNote] = useState("Loading…");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return window.location.assign("/login");
      const { data: roles } = await supabase.from("role_assignments").select("role,location_id").eq("user_id", user.id);
      const everywhere = roles?.some((r) => r.role === "platform_admin");
      const ids = (roles ?? []).map((r) => r.location_id).filter(Boolean);
      const query = supabase.from("locations").select("id,name").order("name");
      const { data } = await (everywhere ? query : query.in("id", ids));
      const list = (data ?? []).map((l) => ({ ...l, manage: Boolean(everywhere || roles?.some((r) => r.location_id === l.id && ["owner", "management"].includes(r.role))) }));
      setGyms(list);
      setGym(list[0]?.id ?? "");
      if (!list.length) setNote("Join a gym to see its events.");
    });
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("list_gym_events", { target: gym });
    setEvents((data ?? []) as Event[]);
    setNote(error ? "Could not load events." : "");
  }, [gym]);

  useEffect(() => {
    if (!gym) return;
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [gym, load]);

  async function run(action: () => PromiseLike<{ data: unknown; error: unknown }>) {
    setBusy(true);
    const { data, error } = await action();
    await load();
    if (error) setNote("That did not save. Please try again.");
    else if (data === "full") setNote("Sorry, that event is full.");
    else if (data === "closed") setNote("That event has already started.");
    setBusy(false);
  }

  const manage = gyms.find((g) => g.id === gym)?.manage;

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const value = (name: string) => String(new FormData(form).get(name) ?? "").trim();
    await run(async () => {
      const result = await createClient().from("gym_events").insert({ location_id: gym, title: value("title"), place: value("place"), details: value("details"), capacity: Number(value("capacity")), starts_at: new Date(value("starts")).toISOString() });
      if (!result.error) form.reset();
      return result;
    });
  }

  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 pb-28 pt-8 text-[#161616]">
      <div className="mx-auto max-w-md">
        <Link href="/app/today" className="inline-flex min-h-11 items-center text-sm font-bold">← Today</Link>
        <h1 className="mt-4 text-4xl tracking-tight">Gym <strong>events.</strong></h1>
        {gyms.length > 1 && (
          <select aria-label="Gym" value={gym} onChange={(e) => setGym(e.target.value)} className={field}>
            {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        {note && <p role="status" className="mt-4 rounded-[24px] bg-white p-4 text-sm font-bold">{note}</p>}
        {gym && !note && events.length === 0 && <p className="mt-4 rounded-[24px] bg-white p-6 text-sm">No upcoming events.</p>}
        {events.map((ev) => (
          <article key={ev.id} className="mt-4 rounded-[24px] bg-white p-6">
            <p className="text-xs font-bold">{new Date(ev.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
            <h2 className="display-font mt-2 text-xl">{ev.title}</h2>
            {ev.place && <p className="mt-1 text-sm text-black/60">{ev.place}</p>}
            {ev.details && <p className="mt-2 text-sm">{ev.details}</p>}
            <p className="mt-2 text-xs font-bold">{ev.going} of {ev.capacity} going</p>
            {ev.names && <p className="mt-1 text-xs text-black/60">{ev.names}</p>}
            <button type="button" disabled={busy || (!ev.joined && ev.going >= ev.capacity)} className={dark}
              onClick={() => run(() => ev.joined ? createClient().from("gym_event_signups").delete().eq("event_id", ev.id) : createClient().rpc("join_gym_event", { target: ev.id }))}>
              {ev.joined ? "Cancel my place" : ev.going >= ev.capacity ? "Full" : "I’m going"}
            </button>
            {manage && <button type="button" disabled={busy} className="ml-3 text-sm font-bold underline" onClick={() => { if (window.confirm("Remove this event and its sign-ups?")) run(() => createClient().from("gym_events").delete().eq("id", ev.id)); }}>Remove</button>}
          </article>
        ))}
        {manage && (
          <form onSubmit={create} className="mt-8 space-y-4 rounded-[24px] bg-white p-6">
            <h2 className="display-font text-xl">New event</h2>
            <label className="block text-sm font-bold">Name<input name="title" required minLength={3} maxLength={120} className={field} /></label>
            <label className="block text-sm font-bold">Date and time<input name="starts" type="datetime-local" required className={field} /></label>
            <label className="block text-sm font-bold">Place<input name="place" maxLength={160} className={field} /></label>
            <label className="block text-sm font-bold">Places available<input name="capacity" type="number" min="1" max="1000" defaultValue="20" required className={field} /></label>
            <label className="block text-sm font-bold">Details<textarea name="details" maxLength={1000} rows={3} className={`${field} h-auto py-3`} /></label>
            <button disabled={busy} className={dark}>Create event</button>
          </form>
        )}
      </div>
    </main>
  );
}
