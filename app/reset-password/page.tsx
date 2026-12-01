"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setMessage("The passwords do not match. Please try again.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage("Your password has been updated. Taking you to sign in…");
      window.setTimeout(() => router.push("/login"), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't update your password. Request a new reset link and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf9f7]">
      <div className="grid min-h-screen lg:grid-cols-[1fr_.9fr]">
        <section className="flex items-center justify-center px-6 py-16 md:px-12">
          <div className="w-full max-w-[460px]">
            <Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
            <p className="section-label mt-16 text-[#ee7640]">SECURE YOUR ACCOUNT</p>
            <h1 className="display-font mt-4 text-4xl font-black leading-[1.05] tracking-[-.07em] md:text-5xl">CHOOSE A<br/>NEW PASSWORD.</h1>
            <p className="mt-5 text-sm leading-6 text-black/55">Create a new password for your KINETIC account. Use at least 8 characters.</p>
            <form onSubmit={handleSubmit} className="mt-9 space-y-4">
              <label className="block text-xs font-bold">NEW PASSWORD<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-2xl border border-black/15 bg-white px-4 py-4 text-sm outline-none transition focus:border-[#ee7640]" placeholder="At least 8 characters"/></label>
              <label className="block text-xs font-bold">CONFIRM NEW PASSWORD<input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-2xl border border-black/15 bg-white px-4 py-4 text-sm outline-none transition focus:border-[#ee7640]" placeholder="Enter it again"/></label>
              {message && <p role="status" className="rounded-xl bg-[#ee7640]/10 p-4 text-sm leading-6 text-[#8b3d1e]">{message}</p>}
              <button disabled={busy} className="orange-button pill flex w-full items-center justify-center gap-3 px-6 py-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? <LoaderCircle className="animate-spin" size={17}/> : null}
                {busy ? "PLEASE WAIT" : "UPDATE PASSWORD"}
                {!busy && <ArrowUpRight size={17}/>}
              </button>
            </form>
            <p className="mt-7 text-sm text-black/55"><Link className="font-bold text-black underline decoration-[#ee7640] underline-offset-4" href="/login">Back to sign in</Link></p>
          </div>
        </section>
        <aside className="relative hidden overflow-hidden bg-[#161616] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <span className="section-label text-white/40">KINETIC / YOUR SPACE</span>
          <div><p className="section-label text-[#ee7640]">BACK IN CONTROL</p><h2 className="display-font mt-6 text-6xl font-black leading-[1.05] tracking-[-.08em]">YOUR<br/>SPACE.<br/><span className="text-[#ee7640]">YOUR</span><br/>PACE.</h2></div>
          <p className="text-xs text-white/30">MOVE WITH PURPOSE.</p>
        </aside>
      </div>
    </main>
  );
}
