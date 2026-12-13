import Link from "next/link";
import { PublicHeader,PublicFooter,PageHero } from "@/components/public-site";
import { createClient } from "@/lib/supabase/server";
import { submitPublicLeadAction } from "./actions";

export const metadata = { title: "Contact KINETIC", description: "Contact a KINETIC gym location, ask a question or request a free trial." };

export default async function ContactPage({searchParams}:{searchParams:Promise<{result?:string;location?:string;product?:string}>}) {
 const supabase=await createClient();
 const [{data:profiles},params]=await Promise.all([
  supabase.from("gym_settings").select("location_id,setting_value,locations(name,phone)").eq("setting_key","public_profile"),
  searchParams,
 ]);
 const publishedProfiles=(profiles??[]).filter(row=>(row.setting_value as unknown as Record<string,unknown>)?.published===true);
 const productInterest=(params.product??"").trim().slice(0,120);
 const requestedLocation=(params.location??"").trim();
 const contactProfiles=requestedLocation?publishedProfiles.filter(row=>row.location_id===requestedLocation):publishedProfiles;
 const notice=params.result==="submitted"?{text:"Thanks — your request has been sent to the gym team. They will follow up using the contact details you provided.",kind:"success"}
  :params.result==="invalid"?{text:"Please check your details and try again. A valid name and email are required.",kind:"error"}
  :params.result==="error"?{text:"We couldn't submit your request just now. Please try again or contact the gym directly.",kind:"error"}:null;
 return <main><PublicHeader/><div className="container-wide py-10"><PageHero eyebrow="We're here to help" title="LET'S TALK" description="Ask a question or request a free trial. Choose your gym location and the team will follow up with you."/>
 {notice&&<p role="status" className={`mt-6 rounded-2xl p-4 text-sm ${notice.kind==="success"?"bg-[#e9f4eb] text-[#245b31]":"bg-white text-[#9b3e25]"}`}>{notice.text}</p>}
 <section className="mt-10 grid gap-5 lg:grid-cols-2">
  {contactProfiles.map(row=>{const v=row.setting_value as unknown as Record<string,string>&{published?:boolean};const location=Array.isArray(row.locations)?row.locations[0]:row.locations;return <article key={row.location_id} className="rounded-[24px] bg-white p-7">
   <p className="section-label text-[#ee7640]">{location?.name??"KINETIC LOCATION"}</p><h2 className="display-font mt-3 text-2xl font-black">{v.business_name??location?.name??"KINETIC"}</h2>
   {v.tagline&&<p className="mt-2 text-xs font-bold text-[#ee7640]">{v.tagline}</p>}{v.description&&<p className="mt-3 text-sm leading-6 text-black/55">{v.description}</p>}
   <div className="mt-5 grid gap-2 text-sm text-black/65">{v.email&&<a href={"mailto:"+v.email}>{v.email}</a>}{(v.phone??location?.phone)&&<a href={"tel:"+(v.phone??location?.phone)}>{v.phone??location?.phone}</a>}{v.address&&<p>{v.address}</p>}{v.website&&<a href={v.website} target="_blank" rel="noreferrer">Visit website</a>}</div>
   <div className="mt-7 border-t border-black/10 pt-6"><p className="section-label text-[#ee7640]">GET IN TOUCH</p><h3 className="display-font mt-2 text-xl font-black">TAKE THE FIRST STEP.</h3>
    <form action={submitPublicLeadAction} className="mt-5 grid gap-3">
     <input type="hidden" name="location_id" value={row.location_id}/>
     <label className="text-xs font-bold">WHAT CAN WE HELP WITH?<select name="request_type" required defaultValue={productInterest ? "product_enquiry" : "free_trial"} className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="free_trial">Request a free trial</option><option value="general_enquiry">General enquiry</option>{productInterest && <option value="product_enquiry">Product enquiry</option>}</select></label>
     <label className="text-xs font-bold">YOUR NAME<input name="full_name" required minLength={2} maxLength={120} autoComplete="name" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
     <label className="text-xs font-bold">EMAIL ADDRESS<input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
     <label className="text-xs font-bold">PHONE (OPTIONAL)<input name="phone" type="tel" maxLength={40} autoComplete="tel" className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
     <label className="text-xs font-bold">MESSAGE (OPTIONAL)<textarea name="message" rows={3} maxLength={1200} defaultValue={productInterest ? "I am interested in " + productInterest + ". Please share details and availability." : ""} placeholder="Tell us what you'd like to know." className="mt-2 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label>
     <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"><label>Leave this field blank<input name="website_url" tabIndex={-1} autoComplete="off"/></label></div>
     <button className="orange-button pill mt-2 px-6 py-4 text-xs font-extrabold">SEND REQUEST</button>
     <p className="text-[11px] leading-5 text-black/40">By submitting, you agree that this location may use your details to respond to this request. No account or membership is created.</p>
    </form>
   </div>
  </article>})}
  {!publishedProfiles.length&&<p className="rounded-2xl bg-white p-7 text-sm text-black/55">Gym contact details and enquiry forms are not published yet. Please use the contact information provided directly by your location.</p>}
 </section>
 <section className="mt-10 grid gap-4 md:grid-cols-2"><article className="rounded-[24px] bg-white p-7"><p className="section-label text-[#ee7640]">MEMBERS</p><h2 className="display-font mt-3 text-2xl font-black">ASK YOUR TEAM</h2><p className="mt-3 text-sm leading-6 text-black/55">Sign in to send a question to your gym team and review replies in your member space.</p><Link href="/login" className="orange-button pill mt-5 inline-flex px-5 py-3 text-xs font-extrabold">MEMBER SIGN IN</Link></article><article className="rounded-[24px] bg-white p-7"><p className="section-label text-[#ee7640]">ALREADY A MEMBER?</p><h2 className="display-font mt-3 text-2xl font-black">YOUR MEMBER SPACE.</h2><p className="mt-3 text-sm leading-6 text-black/55">Sign in to manage your profile, bookings and membership enquiries.</p><Link href="/register" className="pill mt-5 inline-flex bg-[#161616] px-5 py-3 text-xs font-extrabold text-white">CREATE ACCOUNT</Link></article></section>
 </div><PublicFooter/></main>;
}
