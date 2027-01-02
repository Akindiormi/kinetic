"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import qrcode from "qrcode-generator";
import { createClient } from "@/lib/supabase/client";

const button = "mt-6 flex h-14 w-full items-center justify-center rounded-full bg-[#161616] text-sm font-bold text-white";
const results: Record<string, [string, string]> = {
  ok: ["You’re in.", "Have a great session."],
  already: ["Already checked in.", "You checked in within the last 3 hours."],
  expired: ["Code expired.", "Scan the code on the front desk screen again."],
  not_member: ["Not a member here.", "Ask the front desk to add you to this gym."],
  off: ["QR check-in is off.", "Please check in at the front desk."],
  signin: ["Sign in first.", "Sign in, then scan the front desk code again."],
  error: ["Something went wrong.", "Please check in at the front desk."],
};

function Scan({ gym, code }: { gym: string; code: string }) {
  const [result, setResult] = useState("");
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setResult("signin");
      const { data: status, error } = await supabase.rpc("check_in_with_code", { target: gym, code });
      setResult(error ? "error" : String(status));
    });
  }, [gym, code]);

  const [title, note] = results[result] ?? ["Checking you in…", ""];
  return (
    <div role="status">
      <h1 className="display-font text-3xl">{title}</h1>
      <p className="mt-3 text-sm text-black/60">{note}</p>
      {result && <Link className={button} href={result === "signin" ? "/login" : "/app"}>{result === "signin" ? "Sign in" : "Go to my space"}</Link>}
    </div>
  );
}

function Desk() {
  const [gyms, setGyms] = useState<{ id: string; name: string }[]>([]);
  const [gym, setGym] = useState("");
  const [svg, setSvg] = useState("");
  const [note, setNote] = useState("Loading…");

  useEffect(() => {
    createClient().from("locations").select("id,name").eq("is_active", true).order("name").then(({ data }) => {
      setGyms(data ?? []);
      if (data?.length) setGym(data[0].id);
      else setNote("No gym found.");
    });
  }, []);

  const refresh = useCallback(async () => {
    const { data, error } = await createClient().rpc("get_check_in_code", { target: gym });
    if (error || !data) {
      setSvg("");
      return setNote(error ? "Only gym staff can show this code. Sign in with a staff account." : "QR check-in is off for this gym. The owner can turn it on.");
    }
    const qr = qrcode(0, "M");
    qr.addData(`${window.location.origin}/check-in?l=${gym}&c=${data}`);
    qr.make();
    setSvg(qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true }));
  }, [gym]);

  useEffect(() => {
    if (!gym) return;
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 15000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [gym, refresh]);

  return (
    <div>
      <h1 className="display-font text-3xl">Scan to check in.</h1>
      {gyms.length > 1 && (
        <select aria-label="Gym" value={gym} onChange={(e) => { setSvg(""); setGym(e.target.value); }} className="mt-4 h-12 w-full rounded-xl border border-black/10 bg-white px-3 text-base">
          {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      )}
      {svg ? <div className="mt-6 overflow-hidden rounded-[24px] bg-white" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="mt-6 text-sm text-black/60">{note}</p>}
      {svg && <p className="mt-3 text-center text-sm text-black/60">Open your iPhone camera and point it here.</p>}
    </div>
  );
}

function CheckIn() {
  const params = useSearchParams();
  const gym = params.get("l");
  const code = params.get("c");
  return gym && code ? <Scan gym={gym} code={code} /> : <Desk />;
}

export default function CheckInPage() {
  return (
    <main className="min-h-screen bg-[#faf9f7] px-5 py-10 text-[#161616]">
      <div className="mx-auto max-w-sm text-center">
        <Link href="/" className="display-font inline-block text-xl">KINETIC<span className="text-[#ee7640]">.</span></Link>
        <div className="mt-8"><Suspense fallback={null}><CheckIn /></Suspense></div>
      </div>
    </main>
  );
}
