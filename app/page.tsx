import Link from "next/link";
import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const classes = [
  { title: "PERSONAL TRAINING", detail: "Coaching built around your goals", tone: "bg-[#f0d8cc]", number: "01", mark: "P" },
  { title: "GROUP TRAINING", detail: "Find your people. Find your pace.", tone: "bg-[#e4e4e1]", number: "02", mark: "G" },
  { title: "STRENGTH", detail: "Build confidence, one session at a time", tone: "bg-[#dedbd5]", number: "03", mark: "S" },
  { title: "MOBILITY", detail: "Move better, feel ready", tone: "bg-[#f2e4dc]", number: "04", mark: "M" },
];

const steps = [
  ["01", "FIND YOUR FOCUS", "Tell us what matters to you."],
  ["02", "MAKE A PLAN", "Explore coaching and classes."],
  ["03", "SHOW UP YOUR WAY", "Train in the gym or wherever life takes you."],
  ["04", "KEEP MOVING", "Get support that fits your routine."],
];

const posters = [
  ["YOUR", "COACH."], ["TRAIN", "TOGETHER."], ["LIFT", "STRONG."], ["MOVE", "FREE."],
  ["FIND", "FOCUS."], ["MAKE A", "PLAN."], ["SHOW", "UP."], ["KEEP", "MOVING."],
];
const themes = [
  { bg: "#161616", text: "#faf9f7", shape: "#ee7640" },
  { bg: "#ee7640", text: "#161616", shape: "#161616" },
  { bg: "#faf9f7", text: "#161616", shape: "#ee7640" },
];

function Shape({ kind, color, bg }: { kind: number; color: string; bg: string }) {
  if (kind === 0) return <g fill={color}>{[1, 0.72, 0.6, 0.24].map((k, i) => <circle key={k} cx="345" cy="70" r={130 * k} fill={i % 2 ? bg : color} />)}</g>;
  if (kind === 1) return <g fill={color}><rect x="215" y="118" width="170" height="10" rx="5" /><path d="M232 78h16v90h-16zM252 92h14v62h-14zM352 78h16v90h-16zM334 92h14v62h-14z" /></g>;
  return <g fill={color}>{[40, 68, 98, 132, 170].map((h, i) => <rect key={h} x={212 + i * 34} y={205 - h} width="28" height={h} rx="7" />)}</g>;
}

function Poster({ index }: { index: number }) {
  const t = themes[index % 3];
  return (
    <svg viewBox="0 0 400 225" role="img" aria-label={`KINETIC: ${posters[index].join(" ")}`} className="mb-4 aspect-video w-full rounded-2xl">
      <rect width="400" height="225" fill={t.bg} />
      <Shape kind={index % 3} color={t.shape} bg={t.bg} />
      <text x="20" y="36" fill={t.text} fontSize="15" className="display-font">KINETIC.</text>
      {posters[index].map((line, i) => <text key={line} x="20" y={164 + i * 32} fill={t.text} fontSize="25" className="display-font">{line}</text>)}
    </svg>
  );
}

export default async function HomePage() {
  const supabase = await createClient();
  const { data: publicProfiles } = await supabase.from("gym_settings").select("setting_value").eq("setting_key", "public_profile").limit(1);
  const candidateProfile = publicProfiles?.[0]?.setting_value as unknown as (Record<string, string> & { published?: boolean }) | undefined;
  const publicProfile = candidateProfile?.published === true ? candidateProfile : undefined;
  const { data: testimonials } = await supabase.from("public_testimonials").select("id,display_name,quote,attribution").eq("is_published", true).order("sort_order").limit(6);

  const brand = publicProfile?.business_name || "KINETIC";

  return (
    <main className="overflow-hidden">
      <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-[#faf9f7]/90 backdrop-blur-2xl">
        <div className="container-wide flex h-[72px] items-center justify-between gap-4 md:h-[82px]">
          <Link href="/" aria-label="KINETIC home" className="display-font text-[22px] font-black tracking-[-.09em] md:text-[25px]">{brand}<span className="text-[#ee7640]">.</span></Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-[12px] font-bold text-black/60 md:flex">
            <a className="transition hover:text-[#ee7640]" href="#classes">Training</a>
            <a className="transition hover:text-[#ee7640]" href="#coaching">Coaching</a>
            <a className="transition hover:text-[#ee7640]" href="#approach">Our approach</a>
            <Link className="transition hover:text-[#ee7640]" href="/pricing">Membership</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className="hidden rounded-full px-4 py-3 text-[11px] font-extrabold tracking-wide transition hover:bg-black/[0.05] sm:inline-flex">SIGN IN</Link>
            <Link href="/register" className="inline-flex items-center rounded-full bg-[#161616] px-4 py-3 text-[10px] font-extrabold tracking-[.08em] text-white transition hover:-translate-y-0.5 hover:bg-[#ee7640] sm:px-5 sm:text-[11px]">GET STARTED <ArrowUpRight className="ml-2" size={15} /></Link>
          </div>
        </div>
      </header>

      <section className="container-wide pt-4 sm:pt-7">
        <div className="relative isolate overflow-hidden rounded-[26px] bg-[#e9e7e2] md:rounded-[34px]">
          <div className="absolute inset-0 -z-10" style={{ backgroundImage: "radial-gradient(circle at 68% 42%, rgba(238,118,64,.19), transparent 31%), linear-gradient(135deg, rgba(255,255,255,.65), transparent 56%), repeating-linear-gradient(135deg, transparent 0 68px, rgba(22,22,22,.025) 69px 70px)" }} />
          <div className="grid min-h-[650px] items-center gap-5 px-6 py-10 sm:px-10 md:min-h-[700px] md:grid-cols-[1.02fr_.98fr] md:gap-8 md:px-14 md:py-14 xl:px-20">
            <div className="relative z-10 max-w-[650px]">
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/60 px-3 py-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ee7640]" />
                <span className="text-[9px] font-extrabold uppercase tracking-[.19em] text-black/60 sm:text-[10px]">{publicProfile?.tagline || "A stronger kind of fitness experience"}</span>
              </div>
              <h1 className="display-font text-[clamp(3.2rem,8.5vw,7.2rem)] font-black leading-[.91] tracking-[-.095em]">
                BUILT<br />BY <span className="text-[#ee7640]">YOU.</span><br />BACKED<br />BY KINETIC<span className="text-[#ee7640]">.</span>
              </h1>
              <p className="mt-7 max-w-[390px] text-[13px] leading-7 text-black/60 sm:text-sm">
                {publicProfile?.description || "Build strength, find your rhythm, and make progress that fits your real life. Your goals set the pace."}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register" className="orange-button pill inline-flex items-center gap-4 px-6 py-4 text-[11px] font-extrabold tracking-[.08em]">START YOUR JOURNEY <ArrowUpRight size={16} /></Link>
                <a href="#classes" className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white/45 px-5 py-4 text-[11px] font-extrabold tracking-[.08em] transition hover:bg-white">EXPLORE <ArrowDown size={14} /></a>
              </div>
              <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 border-t border-black/10 pt-6">
                {["TRAIN WITH PURPOSE", "MOVE AT YOUR PACE", "GROW YOUR WAY"].map((item) => <span key={item} className="flex items-center gap-2 text-[9px] font-extrabold tracking-[.12em] text-black/45"><Check size={12} className="text-[#ee7640]" />{item}</span>)}
              </div>
            </div>

            <div className="relative mx-auto flex h-[360px] w-full max-w-[540px] items-center justify-center md:h-[590px]">
              <div className="absolute h-[290px] w-[290px] rounded-full border border-[#ee7640]/20 md:h-[450px] md:w-[450px]" />
              <div className="absolute h-[245px] w-[245px] rounded-full bg-[#ee7640]/15 blur-3xl md:h-[390px] md:w-[390px]" />
              <div className="relative flex h-[315px] w-[245px] rotate-[-4deg] flex-col justify-between overflow-hidden rounded-[46%_46%_24px_24px] border border-white/70 bg-gradient-to-br from-[#f9f7f2] via-[#d6d2ca] to-[#a9a49a] p-5 shadow-[0_30px_70px_rgba(22,22,22,.15)] md:h-[490px] md:w-[350px] md:p-7">
                <div className="absolute inset-0 opacity-40" style={{ backgroundImage: "repeating-linear-gradient(115deg, transparent 0 22px, rgba(255,255,255,.55) 23px 24px)" }} />
                <div className="relative flex items-center justify-between text-[9px] font-extrabold tracking-[.2em] text-black/45"><span>MOVE WITH PURPOSE</span><span>01 / 04</span></div>
                <div className="relative -ml-2">
                  <span className="display-font block text-[150px] font-black leading-[.8] tracking-[-.16em] text-[#161616]/90 md:text-[220px]">K<span className="text-[#ee7640]">.</span></span>
                  <p className="ml-3 mt-5 text-[9px] font-extrabold uppercase tracking-[.25em] text-black/50 md:text-[10px]">Strength in every step</p>
                </div>
                <div className="relative flex items-end justify-between border-t border-black/15 pt-4">
                  <span className="text-[9px] font-bold uppercase tracking-[.16em] text-black/45">Your training story<br />starts here.</span>
                  <span className="display-font text-3xl font-black tracking-[-.1em] text-black/70">K/01</span>
                </div>
              </div>
              <div className="absolute bottom-5 left-0 rounded-2xl border border-black/[0.05] bg-white/90 p-4 shadow-[0_14px_35px_rgba(22,22,22,.10)] backdrop-blur-xl sm:bottom-10">
                <p className="display-font text-2xl font-black tracking-[-.08em]">01<span className="text-[#ee7640]">.</span></p>
                <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[.15em] text-black/45">One step at a time</p>
              </div>
              <div className="absolute right-0 top-8 hidden rounded-full border border-black/10 bg-white/60 px-4 py-3 text-[9px] font-extrabold uppercase tracking-[.18em] text-black/50 sm:block">Progress, not pressure</div>
            </div>
          </div>
          <div className="absolute bottom-5 right-7 hidden items-center gap-2 text-[9px] font-extrabold uppercase tracking-[.18em] text-black/35 md:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#ee7640]" /> BUILT AROUND REAL LIFE</div>
        </div>
      </section>

      <section id="classes" className="container-wide py-20 sm:py-24 md:py-32">
        <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
          <div><p className="section-label mb-4 text-[#ee7640]">Find your kind of movement</p><h2 className="display-font text-[clamp(2.4rem,6vw,5.2rem)] font-black leading-[.98] tracking-[-.085em]">FIND YOUR<br />NEXT <span className="text-[#ee7640]">MOVE.</span></h2></div>
          <p className="max-w-sm text-[13px] leading-7 text-black/55">Different goals. Different starting points. Explore ways to move that work for you, and build a routine you can actually keep.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {classes.map((item, i) => (
            <article key={item.title} className={`group relative overflow-hidden rounded-[24px] ${item.tone} p-4 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_35px_rgba(22,22,22,.09)] ${i % 2 === 1 ? "lg:mt-10" : ""}`}>
              <Poster index={i} />
              <div className="px-1 pb-2 pt-5">
                <h3 className="text-[11px] font-extrabold tracking-[.08em]">{item.title}</h3>
                <p className="mt-2 text-[11px] leading-5 text-black/55">{item.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="coaching" className="container-wide pb-20 sm:pb-24 md:pb-32">
        <div className="grid overflow-hidden rounded-[28px] bg-[#161616] text-white md:grid-cols-[.92fr_1.08fr] md:rounded-[34px]">
          <div className="relative flex min-h-[300px] items-center justify-center overflow-hidden bg-[#ee7640] p-8 sm:min-h-[380px] md:min-h-[500px]">
            <div className="absolute h-[280px] w-[280px] rounded-full border border-white/25 sm:h-[380px] sm:w-[380px]" />
            <div className="absolute h-[220px] w-[220px] rounded-full border border-white/20 sm:h-[310px] sm:w-[310px]" />
            <div className="display-font relative text-[145px] font-black leading-none tracking-[-.16em] text-white sm:text-[190px]">K<span className="text-black/20">.</span></div>
            <span className="absolute bottom-7 left-7 text-[9px] font-extrabold uppercase tracking-[.2em] text-white/65">Built for your next level</span>
          </div>
          <div className="flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-14 md:px-16">
            <p className="section-label text-[#ee7640]">Coaching that sees you</p>
            <h2 className="display-font mt-5 text-[clamp(2.2rem,5vw,4.2rem)] font-black leading-[1.02] tracking-[-.08em]">YOUR GOALS.<br />YOUR PACE.</h2>
            <p className="mt-6 max-w-md text-[13px] leading-7 text-white/55">Work with a coach, explore a class, or find a routine that fits your day. The right support starts with listening, then grows with you.</p>
            <Link href="/coaches" className="mt-8 inline-flex w-fit items-center gap-4 rounded-full bg-white px-6 py-4 text-[10px] font-extrabold tracking-[.08em] text-black transition hover:-translate-y-0.5 hover:bg-[#ee7640] hover:text-white">MEET THE COACHES <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </section>

      <section id="approach" className="container-wide pb-20 sm:pb-24 md:pb-32">
        <div className="mb-10 flex flex-col justify-between gap-4 md:mb-14 md:flex-row md:items-end">
          <div><p className="section-label mb-4 text-[#ee7640]">A simple way forward</p><h2 className="display-font text-[clamp(2.4rem,6vw,5.2rem)] font-black leading-[.98] tracking-[-.085em]">PROGRESS<br />THAT <span className="text-[#ee7640]">FITS.</span></h2></div>
          <p className="max-w-xs text-[13px] leading-7 text-black/55">No perfect starting point needed. Just take the next step that feels right for you.</p>
        </div>
        <div className="grid gap-7 border-t border-black/10 pt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {steps.map(([number, title, description]) => (
            <div key={number} className="group">
              <div className="flex items-center justify-between"><span className="display-font text-[12px] font-bold text-[#ee7640]">{number}</span><span className="h-px flex-1 bg-black/10 ml-4 transition group-hover:bg-[#ee7640]/50" /></div>
              <Poster index={4 + Number(number) - 1} />
              <h3 className="display-font text-[11px] font-black tracking-[-.03em]">{title}</h3>
              <p className="mt-3 max-w-[230px] text-[12px] leading-6 text-black/50">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {(testimonials?.length ?? 0) > 0 && (
        <section className="container-wide pb-20 sm:pb-24">
          <div className="mb-9 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><p className="section-label text-[#ee7640]">Community voices</p><h2 className="display-font mt-3 text-[clamp(2.2rem,5vw,4.4rem)] font-black leading-[1] tracking-[-.08em]">REAL PEOPLE.<br />REAL <span className="text-[#ee7640]">PROGRESS.</span></h2></div>
            <Link href="/reviews" className="inline-flex w-fit items-center gap-2 text-[10px] font-extrabold tracking-[.1em] transition hover:text-[#ee7640]">ALL STORIES <ArrowUpRight size={15} /></Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {testimonials?.map((item) => <article key={item.id} className="rounded-[22px] border border-black/[0.06] bg-white p-6 sm:p-7"><p className="display-font text-4xl leading-none text-[#ee7640]">“</p><p className="mt-3 text-[13px] leading-7 text-black/65">{item.quote}</p><div className="mt-6 border-t border-black/[0.06] pt-4"><p className="text-[11px] font-extrabold">{item.display_name}</p>{item.attribution && <p className="mt-1 text-[10px] text-black/40">{item.attribution}</p>}</div></article>)}
          </div>
        </section>
      )}

      <section className="container-wide pb-20 sm:pb-24">
        <div className="relative isolate overflow-hidden rounded-[28px] bg-[#ee7640] px-7 py-9 text-white sm:px-12 sm:py-14 md:rounded-[34px] md:px-16 md:py-16">
          <div className="absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full border-[45px] border-white/[0.10]" />
          <div className="grid gap-8 md:grid-cols-[1fr_.8fr] md:items-end">
            <div><p className="section-label text-white/70">Your next chapter</p><h2 className="display-font mt-5 text-[clamp(2.6rem,6vw,5.3rem)] font-black leading-[.95] tracking-[-.09em]">MAKE ROOM<br />TO <span className="text-[#161616]">MOVE.</span></h2></div>
            <div><p className="max-w-sm text-[13px] leading-7 text-white/85">Explore membership options and find the right way to get started. Final plans and pricing will be confirmed by the gym.</p><Link href="/pricing" className="mt-7 inline-flex items-center gap-4 rounded-full bg-white px-6 py-4 text-[10px] font-extrabold tracking-[.08em] text-black transition hover:-translate-y-0.5">EXPLORE MEMBERSHIP <ArrowUpRight size={16} /></Link></div>
          </div>
        </div>
      </section>

      <footer id="contact" className="bg-[#161616] py-12 text-white sm:py-16">
        <div className="container-wide">
          <div className="flex flex-col justify-between gap-10 border-b border-white/10 pb-10 md:flex-row md:items-start">
            <div><Link href="/" className="display-font text-3xl font-black tracking-[-.09em]">{brand}<span className="text-[#ee7640]">.</span></Link><p className="mt-4 max-w-xs text-[12px] leading-6 text-white/45">A supportive fitness experience. Built around real people, real routines, and progress that lasts.</p></div>
            <div className="grid grid-cols-2 gap-12 text-[12px] sm:gap-20">
              <div><p className="section-label mb-5 text-white/35">Explore</p><Link className="mb-3 block text-white/65 transition hover:text-[#ee7640]" href="/classes">Classes</Link><Link className="mb-3 block text-white/65 transition hover:text-[#ee7640]" href="/coaches">Coaches</Link><Link className="mb-3 block text-white/65 transition hover:text-[#ee7640]" href="/schedule">Schedule</Link><Link className="block text-white/65 transition hover:text-[#ee7640]" href="/pricing">Membership</Link></div>
              <div><p className="section-label mb-5 text-white/35">Get in touch</p><Link className="mb-3 block text-white/65 transition hover:text-[#ee7640]" href="/contact">Contact</Link><Link className="block text-white/65 transition hover:text-[#ee7640]" href="/about">About KINETIC</Link></div>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-3 pt-6 text-[9px] font-semibold uppercase tracking-[.13em] text-white/30 sm:flex-row"><span>© {new Date().getFullYear()} {brand}. All rights reserved.</span><span className="flex gap-5"><Link className="transition hover:text-white" href="/privacy">Privacy</Link><Link className="transition hover:text-white" href="/terms">Terms</Link><span>Move with purpose.</span></span></div>
        </div>
      </footer>
    </main>
  );
}
