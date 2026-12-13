import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bell, Mail, MessageSquareText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { saveNotificationPreferencesAction } from "./actions";

export default async function NotificationPreferencesPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const [{ data: preferences }, { data: profile }, params] = await Promise.all([
    supabase.from("member_notification_preferences").select("email_enabled,sms_enabled").eq("user_id", user.id).maybeSingle(),
    supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle(),
    searchParams,
  ]);
  const notices: Record<string, string> = {
    saved: "Your notification preferences have been saved.",
    phone_required: "Add a phone number to your profile before enabling SMS notifications.",
    error: "We could not save your preferences. Please try again.",
    consent_error: "Your preferences were saved, but the SMS consent record could not be saved. Please contact support before enabling SMS delivery.",
  };
  return <main className="min-h-screen bg-[#f3f2ef]">
    <header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER SETTINGS</span></div></header>
    <div className="container-wide py-9 md:py-12">
      <Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
      <section className="mt-6 max-w-3xl rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><Bell className="text-[#ee7640]" size={25}/><p className="section-label mt-5 text-[#ee7640]">YOUR COMMUNICATION</p><h1 className="display-font mt-2 text-4xl font-black tracking-[-.08em] md:text-5xl">STAY IN THE LOOP<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Choose how KINETIC may contact you. You can change these preferences at any time.</p></section>
      {params.result && notices[params.result] && <p role={params.result === "saved" ? "status" : "alert"} className="mt-5 rounded-2xl bg-white p-4 text-sm">{notices[params.result]}</p>}
      <section className="mt-6 max-w-3xl rounded-[26px] bg-white p-6 md:p-8">
        <form action={saveNotificationPreferencesAction} className="grid gap-6">
          <label className="flex items-start gap-4"><Mail className="mt-1 text-[#ee7640]" size={22}/><span className="flex-1"><span className="block text-sm font-bold">Email notifications</span><span className="mt-1 block text-xs leading-5 text-black/50">Receive permitted gym updates and service messages by email. Essential account and security messages may still be sent.</span></span><input aria-label="Enable email notifications" type="checkbox" name="email_enabled" defaultChecked={preferences?.email_enabled ?? true} className="mt-1 size-5 accent-[#ee7640]"/></label>
          <div className="h-px bg-black/10"/>
          <label className="flex items-start gap-4"><MessageSquareText className="mt-1 text-[#ee7640]" size={22}/><span className="flex-1"><span className="block text-sm font-bold">SMS notifications</span><span className="mt-1 block text-xs leading-5 text-black/50">Optional text messages about gym services and bookings. Your profile phone: {profile?.phone ? profile.phone : "No phone number added"}.</span></span><input aria-label="Consent to SMS notifications" type="checkbox" name="sms_enabled" defaultChecked={preferences?.sms_enabled ?? false} className="mt-1 size-5 accent-[#ee7640]"/></label>
          <p className="rounded-2xl bg-[#f3f2ef] p-4 text-xs leading-6 text-black/55">By enabling SMS, you expressly agree to receive automated text messages from your gym about its services. Message frequency varies. Message and data rates may apply. Reply STOP to opt out and HELP for help. Consent is not a condition of membership or purchase. SMS delivery is not active yet; this setting records your choice only.</p>
          <button className="w-full rounded-full bg-[#ee7640] px-6 py-4 text-xs font-black tracking-wider text-white sm:w-auto">SAVE PREFERENCES</button>
        </form>
      </section>
    </div>
  </main>;
}
