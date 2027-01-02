import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Trophy, Users, Flame, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createCommunityPostAction, joinChallengeAction, createChallengeAction } from "./actions";

function streakDays(events:{occurred_at:string}[]){
 const days=new Set(events.map(e=>new Date(e.occurred_at).toISOString().slice(0,10)));
 let count=0;const cursor=new Date();cursor.setUTCHours(0,0,0,0);
 if(!days.has(cursor.toISOString().slice(0,10)))cursor.setUTCDate(cursor.getUTCDate()-1);
 while(days.has(cursor.toISOString().slice(0,10))){count++;cursor.setUTCDate(cursor.getUTCDate()-1);}
 return count;
}

// Progress counts only activity dated inside the challenge.
function progress(c:{challenge_type:string;starts_on:string;ends_on:string},events:{activity_type:string;occurred_at:string}[]){
 const inside=events.filter(e=>{const d=e.occurred_at.slice(0,10);return d>=c.starts_on&&d<=c.ends_on;});
 if(c.challenge_type!=="streak_days")return inside.filter(e=>e.activity_type===(c.challenge_type==="workouts"?"workout_completed":"food_logged")).length;
 const days=[...new Set(inside.filter(e=>e.activity_type==="workout_completed"||e.activity_type==="food_logged").map(e=>Date.parse(e.occurred_at.slice(0,10))/864e5))].sort((a,b)=>a-b);
 let best=0,run=0;days.forEach((d,i)=>{run=i&&d-days[i-1]===1?run+1:1;best=Math.max(best,run);});
 return best;
}

export default async function CommunityPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
 const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)redirect("/login");
 const [{data:roles},{data:events},{data:posts},{data:challenges},{data:entries},params]=await Promise.all([
  supabase.from("role_assignments").select("location_id,role").eq("user_id",user.id),
  supabase.from("member_activity_events").select("activity_type,points,occurred_at").eq("member_id",user.id).order("occurred_at",{ascending:false}).limit(500),
  supabase.from("community_posts").select("id,body,created_at,author_id,profiles(full_name)").order("created_at",{ascending:false}).limit(50),
  supabase.from("member_challenges").select("id,title,description,challenge_type,target_count,starts_on,ends_on").eq("is_published",true).order("starts_on",{ascending:true}).limit(30),
  supabase.from("member_challenge_entries").select("challenge_id").eq("member_id",user.id),
  searchParams
 ]);
 const memberLocation=roles?.find(r=>r.role==="member")?.location_id;
 const isCoach=Boolean(roles?.some(r=>["trainer","management","owner"].includes(r.role)));
 const myChallenges=new Set((entries??[]).map(e=>e.challenge_id));
 const points=(events??[]).reduce((sum,e)=>sum+Number(e.points||0),0);
 const streak=streakDays((events??[]).filter(e=>e.activity_type==="workout_completed"||e.activity_type==="food_logged"));
 const messages:Record<string,string>={posted:"Your update has been shared.",joined:"You joined the challenge.",invalid:"Check your post or challenge details.",error:"Your update could not be published.", "join-error":"Could not join that challenge.", "challenge-created":"Challenge published for your gym.", "challenge-invalid":"Check the challenge details and dates.", "challenge-error":"Could not publish the challenge. Check your gym role and migration."};
 const notice=params.result?messages[params.result]:null;
 return <main className="min-h-screen bg-[#f3f2ef]"><header className="border-b border-black/10 bg-[#faf9f7]"><div className="container-wide flex h-20 items-center justify-between"><Link href="/" className="display-font text-2xl font-black tracking-[-.09em]">KINETIC<span className="text-[#ee7640]">.</span></Link><span className="section-label text-black/45">MEMBER COMMUNITY</span></div></header><div className="container-wide py-9 md:py-12"><Link href="/app" className="inline-flex items-center gap-2 text-xs font-bold text-black/50"><ArrowLeft size={14}/> MEMBER HOME</Link>
 <section className="mt-7 rounded-[30px] bg-[#161616] p-7 text-white md:p-10"><p className="section-label text-[#ee7640]">STRONGER TOGETHER</p><h1 className="display-font mt-3 text-4xl font-black tracking-[-.08em] md:text-6xl">SHOW UP.<br/>LEVEL UP<span className="text-[#ee7640]">.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Celebrate consistency, join gym challenges and share progress with your training community.</p></section>
 {notice&&<p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm">{notice}</p>}
 <div className="mt-6 grid gap-3 sm:grid-cols-3"><article className="rounded-[22px] bg-white p-5"><Flame className="text-[#ee7640]"/><p className="display-font mt-4 text-3xl font-black">{streak}</p><p className="mt-1 text-[10px] font-bold text-black/45">DAY ACTIVITY STREAK</p></article><article className="rounded-[22px] bg-white p-5"><Trophy className="text-[#ee7640]"/><p className="display-font mt-4 text-3xl font-black">{points}</p><p className="mt-1 text-[10px] font-bold text-black/45">COMMUNITY POINTS</p></article><article className="rounded-[22px] bg-white p-5"><Users className="text-[#ee7640]"/><p className="display-font mt-4 text-3xl font-black">{myChallenges.size}</p><p className="mt-1 text-[10px] font-bold text-black/45">CHALLENGES JOINED</p></article></div>
 <div className="mt-8 grid gap-5 lg:grid-cols-[.9fr_1.1fr]"><section className="space-y-5"><div className="rounded-[24px] bg-white p-6"><p className="section-label text-[#ee7640]">SHARE WITH YOUR GYM</p><h2 className="display-font mt-1 text-2xl font-black">COMMUNITY WALL</h2><form action={createCommunityPostAction} className="mt-4"><textarea name="body" required maxLength={1200} rows={4} placeholder="Share a win, a question or a little encouragement..." className="w-full rounded-xl border border-black/10 bg-[#faf9f7] p-4 text-sm"/><button className="orange-button pill mt-3 w-full px-5 py-4 text-xs font-extrabold">SHARE UPDATE</button></form></div>
 {isCoach&&<div className="rounded-[24px] bg-white p-6"><p className="section-label text-[#ee7640]">COACH TOOLS</p><h2 className="display-font mt-1 text-2xl font-black">CREATE A CHALLENGE</h2><form action={createChallengeAction} className="mt-4 grid gap-3"><input name="title" required maxLength={120} placeholder="Challenge name" className="w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/><textarea name="description" required rows={2} placeholder="What should members aim for?" className="w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/><select name="challenge_type" className="w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"><option value="workouts">Complete workouts</option><option value="food_logs">Log meals</option><option value="streak_days">Build activity days</option></select><label className="text-xs font-bold">TARGET<input name="target_count" type="number" min="1" max="365" defaultValue="5" className="mt-1 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-4 py-3 text-sm"/></label><div className="grid grid-cols-2 gap-2"><label className="text-xs font-bold">START<input name="starts_on" type="date" required className="mt-1 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-2 py-3 text-sm"/></label><label className="text-xs font-bold">END<input name="ends_on" type="date" required className="mt-1 w-full rounded-xl border border-black/10 bg-[#faf9f7] px-2 py-3 text-sm"/></label></div><button className="orange-button pill px-5 py-4 text-xs font-extrabold">PUBLISH CHALLENGE</button></form></div>}</section>
 <section className="space-y-5"><div className="rounded-[24px] bg-white p-6"><p className="section-label text-[#ee7640]">GYM CHALLENGES</p><h2 className="display-font mt-1 text-2xl font-black">TAKE THE CHALLENGE</h2><div className="mt-4 space-y-3">{(challenges??[]).map(c=><article key={c.id} className="rounded-xl bg-[#f7f6f3] p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">{c.title}</p><p className="mt-1 text-xs leading-5 text-black/50">{c.description}</p></div><span className="rounded-full bg-white px-3 py-2 text-[9px] font-bold">{c.target_count} {c.challenge_type==="workouts"?"WORKOUTS":c.challenge_type==="food_logs"?"FOOD LOGS":"DAYS"}</span></div><p className="mt-3 text-[10px] text-black/40">{c.starts_on} — {c.ends_on}</p>{myChallenges.has(c.id)?<div className="mt-3"><p className="text-xs font-bold">{progress(c,events??[])>=c.target_count?"Challenge complete!":`${progress(c,events??[])} of ${c.target_count} done`}</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-[#ee7640]" style={{width:`${Math.min(100,(progress(c,events??[])/c.target_count)*100)}%`}}/></div></div>:<form action={joinChallengeAction} className="mt-3"><input type="hidden" name="challenge_id" value={c.id}/><button className="rounded-full bg-[#161616] px-4 py-2 text-[10px] font-bold text-white">JOIN CHALLENGE</button></form>}</article>)}{!challenges?.length&&<p className="text-sm text-black/45">No active challenges at your gym yet.</p>}</div></div>
 <div className="rounded-[24px] bg-white p-6"><p className="section-label text-[#ee7640]">LATEST FROM MEMBERS</p><h2 className="display-font mt-1 text-2xl font-black">THE WALL</h2><div className="mt-4 space-y-3">{(posts??[]).map(p=><article key={p.id} className="rounded-xl bg-[#f7f6f3] p-4"><p className="text-xs font-bold">{(p.profiles as unknown as {full_name:string}|null)?.full_name||"Gym member"}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-black/65">{p.body}</p><p className="mt-3 text-[10px] text-black/35">{new Date(p.created_at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</p></article>)}{!posts?.length&&<p className="text-sm text-black/45">Be the first to share something with your gym.</p>}</div></div></section></div>
 <p className="mt-6 text-xs leading-5 text-black/40">Streaks count days with a logged workout or food diary entry. Points are lightweight participation rewards, not a measure of health or fitness.</p>
 </div></main>;
}
