"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setMessage("If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't send a reset link. Please try again.");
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
            <p className="section-label mt-16 text-[#ee7640]">ACCOUNT RECOVERY</p>
            <h1 className="display-font mt-4 text-4xl font-black leading-[1.05] tracking-[-.07em] md:text-5xl">RESET YOUR<br/>PASSWORD.</h1>
            <p className="mt-5 text-sm leading-6 text-black/55">Enter the email address connected to your KINETIC account. We’ll send you a secure reset link.</p>
            <form onSubmit={handleSubmit} className="mt-9 space-y-4">
              <label className="block text-xs font-bold">EMAIL ADDRESS<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-2xl border border-black/15 bg-white px-4 py-4 text-sm outline-none transition focus:border-[#ee7640]" placeholder="you@example.com"/></label>
              {message && <p role="status" className="rounded-xl bg-[#ee7640]/10 p-4 text-sm leading-6 text-[#8b3d1e]">{message}</p>}
              <button disabled={busy} className="orange-button pill flex w-full items-center justify-center gap-3 px-6 py-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? <LoaderCircle className="animate-spin" size={17}/> : null}
                {busy ? "PLEASE WAIT" : "SEND RESET LINK"}
                {!busy && <ArrowUpRight size={17}/>}
              </button>
            </form>
            <p className="mt-7 text-sm text-black/55"><Link className="font-bold text-black underline decoration-[#ee7640] underline-offset-4" href="/login">Back to sign in</Link></p>
          </div>
        </section>
        <aside className="relative hidden overflow-hidden bg-[#161616] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <span className="section-label text-white/40">KINETIC / YOUR SPACE</span>
          <div><p className="section-label text-[#ee7640]">A FRESH START</p><h2 className="display-font mt-6 text-6xl font-black leading-[1.05] tracking-[-.08em]">KEEP<br/>MOVING.<br/><span className="text-[#ee7640]">WE’VE</span><br/>GOT YOU.</h2></div>
          <p className="text-xs text-white/30">MOVE WITH PURPOSE.</p>
        </aside>
      </div>
    </main>
  );
}
