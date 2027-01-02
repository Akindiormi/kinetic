"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

type AuthMode = "login" | "register";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const isRegister = mode === "register";
  const recoveryError = searchParams.get("error") === "recovery"
    ? searchParams.get("reason")
    : null;
  const recoveryErrorMessage = recoveryError === "missing_code"
    ? "This reset link did not include a verification code. Request a fresh password reset email and open the newest link."
    : recoveryError === "exchange_failed"
      ? "We couldn't verify this reset link. It may have expired or been opened in a different browser. Request a fresh link and open it in the same browser."
      : recoveryError === "callback_error"
        ? "We hit a problem completing password recovery. Please request a fresh reset link."
        : null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const supabase = createClient();
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/app");
          router.refresh();
        } else {
          setMessage("Check your email for a confirmation link to finish creating your account.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const next = searchParams.get("next");
        router.push(next?.startsWith("/") ? next : "/app");
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!email.trim()) {
      setMessage("Enter your email address first, then tap resend confirmation.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
      setMessage("If this account is awaiting confirmation, a new confirmation email has been sent. Check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't resend the confirmation email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = "mt-2 h-14 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 text-base font-normal outline-none focus:border-[#ee7640]";

  return (
    <div className="w-full max-w-[440px]">
      <Link href="/" className="display-font inline-block text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link>
      <h1 className="mt-8 text-4xl tracking-tight">{isRegister ? <>Make your <strong>move.</strong></> : <>Good to <strong>see you.</strong></>}</h1>
      <p className="mt-2 text-sm text-black/60">{isRegister ? "Create your account in under a minute." : "Sign in to your KINETIC space."}</p>

      <nav aria-label="Account" className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-black/5 p-1 text-center text-sm font-bold">
        {(["login", "register"] as const).map((m) => <Link key={m} href={`/${m}`} aria-current={m === mode ? "page" : undefined} className={`flex h-11 items-center justify-center rounded-full ${m === mode ? "bg-[#161616] text-white" : ""}`}>{m === "login" ? "Sign in" : "Create account"}</Link>)}
      </nav>

      <div className="mt-4 rounded-[24px] bg-white p-6 shadow-[0_8px_28px_rgba(22,22,22,.06)]">
        {recoveryErrorMessage && <p role="alert" className="mb-4 rounded-xl bg-[#ee7640]/10 p-4 text-sm text-[#8b3d1e]">{recoveryErrorMessage}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && <label className="block text-sm font-bold">Full name<input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Your name" /></label>}
          <label className="block text-sm font-bold">Email<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="you@example.com" /></label>
          <div className="relative">
            <label className="block text-sm font-bold">Password<input required minLength={8} type={show ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} pr-20`} placeholder="At least 8 characters" /></label>
            <button type="button" onClick={() => setShow(!show)} className="absolute bottom-1.5 right-2 px-3 text-sm font-bold">{show ? "Hide" : "Show"}</button>
          </div>
          {!isRegister && <Link href="/forgot-password" className="text-sm font-bold underline decoration-[#ee7640] underline-offset-4">Forgot password?</Link>}
          {message && <p role="status" className="rounded-xl bg-[#ee7640]/10 p-4 text-sm text-[#8b3d1e]">{message}</p>}
          <button disabled={busy} className="orange-button pill flex h-14 w-full items-center justify-center gap-3 text-base font-bold disabled:opacity-60">
            {busy ? <><LoaderCircle className="animate-spin" size={18} />Please wait</> : <>{isRegister ? "Create account" : "Sign in"}<ArrowUpRight size={18} /></>}
          </button>
        </form>
      </div>
      {!isRegister && <button type="button" disabled={busy} onClick={resendConfirmation} className="mt-3 w-full text-sm text-black/60 underline underline-offset-4">Resend confirmation email</button>}
      <p className="mt-6 text-center text-xs leading-5 text-black/60">By continuing, you agree to the gym’s applicable terms and privacy notice. These will be published here once approved by the gym owner.</p>
    </div>
  );
}
