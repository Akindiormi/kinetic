"use client";

import { FormEvent, useState } from "react";

export default function StagingAdminResetPage() {
  const [accessCode, setAccessCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    if (password !== confirmPassword) {
      setStatus("The passwords do not match.");
      return;
    }
    if (password.length < 16) {
      setStatus("Use at least 16 characters.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/staging/reset-admin-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-kinetic-reset-token": accessCode,
        },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      setStatus(result.message || result.error || "Request failed.");
      if (response.ok) {
        setAccessCode("");
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      setStatus("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#161616] px-5 py-16 text-white">
      <section className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.06] p-7 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#EE7640]">KINETIC · staging only</p>
        <h1 className="mt-4 text-3xl font-bold">Reset admin password</h1>
        <p className="mt-3 text-sm leading-6 text-white/65">This one-time page changes only the staging admin account. Choose a new password you have not used elsewhere.</p>
        <form className="mt-8 space-y-4" onSubmit={submit}>
          <label className="block text-sm">One-time access code
            <input required autoComplete="off" value={accessCode} onChange={e => setAccessCode(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none focus:border-[#EE7640]" />
          </label>
          <label className="block text-sm">New password
            <input required type="password" minLength={16} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none focus:border-[#EE7640]" />
          </label>
          <label className="block text-sm">Confirm new password
            <input required type="password" minLength={16} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none focus:border-[#EE7640]" />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-[#EE7640] px-4 py-3 font-semibold text-black disabled:opacity-50">{busy ? "Updating..." : "Update staging password"}</button>
        </form>
        {status && <p role="status" className="mt-5 rounded-xl bg-white/10 p-3 text-sm">{status}</p>}
      </section>
    </main>
  );
}
