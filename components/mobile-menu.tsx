"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Item = [label: string, href: string];
const site: Item[] = [["Home", "/"], ["Classes", "/classes"], ["Coaches", "/coaches"], ["Schedule", "/schedule"], ["Membership", "/pricing"], ["Pro shop", "/shop"], ["Reviews", "/reviews"], ["About", "/about"], ["Contact", "/contact"], ["Sign in", "/login"], ["Create account", "/register"]];
const member: Item[] = [["Home", "/app"], ["Today", "/app/today"], ["Classes", "/app/classes"], ["Bookings", "/app/bookings"], ["Workouts", "/app/workouts"], ["Membership", "/app/membership"], ["Attendance", "/app/attendance"], ["Nutrition", "/app/nutrition"], ["Community", "/app/community"], ["Shout-outs", "/app/shout-outs"], ["Events", "/app/events"], ["My progress", "/app/progress"], ["Learn", "/app/learn"], ["Ask trainer", "/app/ask-trainer"], ["Notifications", "/app/notifications"]];
const admin: Item[] = [["Admin home", "/app/admin"], ["My day", "/app/today"], ["Management", "/app/management"], ["Who’s slipping", "/app/management/slipping"], ["Members", "/app/management/members"], ["Classes", "/app/management/classes"], ["Memberships", "/app/management/memberships"], ["Team", "/app/management/team"], ["Check-in", "/app/management/check-in"], ["Reports", "/app/management/reports"], ["Shop", "/app/management/shop"], ["Learning", "/app/management/learning"], ["Testimonials", "/app/management/testimonials"], ["Public profile", "/app/management/public-profile"], ["Shout-outs", "/app/shout-outs"], ["Events", "/app/events"], ["My progress", "/app/progress"], ["View website", "/"]];

export function MobileMenu() {
  const path = usePathname();
  return <Sheet key={path} path={path} />;
}

function Sheet({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const isAdmin = /^\/app\/(admin|management)/.test(path);
  const inApp = /^\/app(\/|$)/.test(path);
  const items = isAdmin ? admin : inApp ? member : site;

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  async function signOut() {
    await createClient().auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="md:hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(true)} className={`fixed right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-[#161616] px-5 text-sm font-bold text-white shadow-[0_8px_28px_rgba(22,22,22,.2)] ${path === "/app/admin" ? "bottom-24" : "bottom-5"}`}>
        <Menu size={20} />Menu
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[100] overflow-y-auto bg-[#161616] px-6 pb-12 pt-4 text-white">
          <div className="flex items-center justify-between">
            <span className="display-font text-2xl">KINETIC<span className="text-[#ee7640]">.</span></span>
            <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10"><X size={22} /></button>
          </div>
          <nav className="mt-6 divide-y divide-white/10">
            {items.map(([label, href]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined} className={`flex min-h-14 items-center text-lg font-bold ${path === href ? "text-[#ee7640]" : ""}`}>{label}</Link>
            ))}
          </nav>
          {inApp && <button type="button" onClick={signOut} className="mt-6 w-full rounded-full border border-white/30 py-4 text-sm font-bold">Sign out</button>}
        </div>
      )}
    </div>
  );
}
