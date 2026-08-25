import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles, ArrowRight, Zap, Layers, Wand2, Palette, LayoutGrid,
  Check, ChevronRight, FileText, Globe, Image as ImageIcon, LayoutTemplate,
  FileArchive, CalendarDays,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import CarouselViewer from "@/components/CarouselViewer";
import { PLATFORMS } from "@/lib/constants";

const DEMO_SLIDES = [
  { purpose: "hook", headline: "Agentic AI is rewriting banking operations", body: "Not automation. Autonomy. Here's what's changing.", cta: "", bg: "linear-gradient(150deg,#0B1F3A 0%,#1D4ED8 60%,#D4AF37 130%)" },
  { purpose: "context", headline: "From rules to reasoning", body: "Old bots followed scripts. Agents pursue goals and adapt in real time.", cta: "", bg: "linear-gradient(150deg,#0B1657 0%,#2962FF 100%)" },
  { purpose: "insight", headline: "3 operations already shifting", body: "Reconciliation, fraud triage and customer resolution now run agent-first.", cta: "", bg: "linear-gradient(150deg,#16245C 0%,#6A48FF 100%)" },
  { purpose: "proof", headline: "Faster, with fewer handoffs", body: "Teams move from queue-clearing to exception-handling and strategy.", cta: "", bg: "linear-gradient(150deg,#1D4ED8 0%,#0B1F3A 100%)" },
  { purpose: "cta", headline: "Ready to move first?", body: "Start with one workflow. Prove it. Then scale.", cta: "Follow for more", bg: "linear-gradient(150deg,#0B1657 0%,#4E59FF 100%)" },
];

const PIPELINE = ["Idea", "Strategy", "Copy", "Design", "Images", "Brand", "Publish"];

const fade = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.55, ease: "easeOut" } };

function Eyebrow({ children, dark = false }) {
  return <span className={`text-xs font-semibold uppercase tracking-[0.22em] ${dark ? "text-[#8FB0FF]" : "text-[#2962FF]"}`}>{children}</span>;
}

function Header({ navigate }) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 backdrop-blur-md bg-white/80 border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <button data-testid="home-logo" onClick={() => navigate("/")} className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-[#0B1657] flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-[#2962FF]" />
          </div>
          <div className="text-left leading-none">
            <span className="font-display font-bold text-lg text-slate-900">CreateEQ</span>
            <span className="block text-[10px] text-slate-400 tracking-wide">by Innoira Agentic Suite</span>
          </div>
        </button>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#create" className="hover:text-slate-900 transition-colors">What you create</a>
          <a href="#campaign" className="hover:text-slate-900 transition-colors">One Brief</a>
          <a href="#modes" className="hover:text-slate-900 transition-colors">Express → Designer</a>
          <button onClick={() => navigate("/pricing")} className="hover:text-slate-900 transition-colors">Pricing</button>
        </nav>
        <div className="flex items-center gap-3">
          <button data-testid="header-login-btn" onClick={() => navigate("/login")} className="text-sm font-semibold text-slate-600 hover:text-slate-900 hidden sm:block">
            Log in
          </button>
          <button data-testid="header-create-free-btn" onClick={() => navigate("/login")} className="inline-flex items-center gap-1.5 cta-primary px-5 py-2.5 text-sm font-semibold">
            Start Free <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

function SectionHeading({ eyebrow, title, subtitle, center = false, dark = false }) {
  return (
    <motion.div {...fade} className={`${center ? "text-center max-w-2xl mx-auto" : "max-w-2xl"}`}>
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 className={`mt-4 font-display text-3xl sm:text-4xl font-bold ${dark ? "text-white" : "text-slate-900"}`}>{title}</h2>
      {subtitle && <p className={`mt-4 text-lg leading-relaxed ${dark ? "text-white/70" : "text-slate-600"}`}>{subtitle}</p>}
    </motion.div>
  );
}

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="bg-white">
      <Header navigate={navigate} />

      {/* 1 · HERO */}
      <section className="relative pt-36 pb-24 overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-40" />
        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
          <div className="rounded-3xl bg-[#1B1E28] p-8 sm:p-10 shadow-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#F2AE4A]" /> Agentic AI Content & Creative Studio
            </div>
            <h1 className="mt-6 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] text-white">
              One Brief. One AI Creative Team. <span className="ceq-gradient-text">Every Platform.</span>
            </h1>
            <p className="mt-6 text-lg text-slate-300 leading-relaxed max-w-xl">
              Turn a single idea into publish-ready posts, carousels, images and full campaigns — with strategy, copy, design and brand built in.
            </p>
            <p className="mt-3 text-sm font-semibold text-[#8FB0FF]">Idea → Campaign → Published.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button data-testid="hero-create-free-btn" onClick={() => navigate("/login")} className="inline-flex items-center gap-2 cta-primary px-7 py-3.5 text-sm font-semibold">
                Start 7-Day Free Trial <ArrowRight className="h-4 w-4" />
              </button>
              <button data-testid="hero-see-pricing-btn" onClick={() => navigate("/pricing")} className="inline-flex items-center gap-2 cta-secondary px-7 py-3.5 text-sm font-semibold">
                See pricing
              </button>
            </div>
            <p className="mt-6 text-base text-slate-400">From idea to campaign in under 10 minutes. No credit card required.</p>
          </div>
          <motion.div {...fade} className="ceq-float">
            <div className="relative rounded-3xl ceq-glass p-3 shadow-2xl">
              <img src="https://static.prod-images.emergentagent.com/jobs/407a2376-b64b-4d39-b757-a1f317563405/images/aefab5fc2f8ea329501b011be6decb5bc73397fe4061d3ab96b6eec2104445f4.jpeg" alt="One brief transforming into a complete multi-platform social campaign" className="w-full rounded-2xl object-cover" />
              <div className="absolute -bottom-4 -left-4 rounded-2xl bg-[#0B1657] px-4 py-3 shadow-xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F2AE4A]">One brief</p>
                <p className="text-sm font-semibold text-white">Every platform</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2 · WHAT YOU CREATE (proof / live demo) */}
      <section id="create" className="py-28 bg-[#F7F8FF] border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading center eyebrow="What you create" title="Real, on-brand assets — not just text" subtitle="Every output is ready to edit, export and publish. Here's a live carousel CreateEQ produces from one prompt." />
          <div className="mt-16 grid lg:grid-cols-2 gap-16 items-center">
            <motion.div {...fade} className="ceq-card rounded-3xl p-8">
              <CarouselViewer slides={DEMO_SLIDES} ratio="4/5" accent="#2962FF" />
            </motion.div>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { icon: LayoutGrid, t: "Carousels & posts", d: "Scroll-stopping multi-slide stories and single posts." },
                { icon: Sparkles, t: "Full campaigns", d: "One brief becomes a coordinated multi-platform campaign." },
                { icon: ImageIcon, t: "AI imagery", d: "Brand-safe, human-centered visuals for every slide." },
                { icon: LayoutTemplate, t: "Industry templates", d: "400+ proven templates tuned to your industry." },
                { icon: FileArchive, t: "One-click export", d: "High-res PNG image packs and PDF, ready to upload." },
                { icon: CalendarDays, t: "Content calendar", d: "Plan and schedule every post by platform and date." },
              ].map((c, i) => {
                const Icon = c.icon;
                return (
                  <motion.div key={c.t} {...fade} transition={{ duration: 0.45, delay: i * 0.05 }} className="rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-md transition-shadow">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2962FF]/10"><Icon className="h-5 w-5 text-[#2962FF]" /></div>
                    <p className="mt-4 font-display font-bold text-slate-900 text-sm">{c.t}</p>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{c.d}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3 · ONE BRIEF -> COMPLETE CAMPAIGN */}
      <section id="campaign" className="py-28 bg-[#0B1657] text-white relative overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-[0.05]" />
        <div className="relative max-w-7xl mx-auto px-6">
          <SectionHeading dark eyebrow="Flagship differentiator" title="One Brief → Complete Campaign" subtitle="Stop rebuilding the same campaign for every platform. Give CreateEQ one brief and your AI creative team builds the whole thing." />
          <div className="mt-16 flex flex-wrap items-center gap-3">
            {PIPELINE.map((step, i) => (
              <React.Fragment key={step}>
                <motion.div {...fade} transition={{ duration: 0.4, delay: i * 0.05 }} className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold">
                  {step}
                </motion.div>
                {i < PIPELINE.length - 1 && <ChevronRight className="h-4 w-4 text-white/30" />}
              </React.Fragment>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            {PLATFORMS.slice(0, 6).map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.id} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm">
                  <Icon className="h-4 w-4" /> {p.label}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 · EXPRESS -> DESIGNER */}
      <section id="modes" className="py-28">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading center eyebrow="Flagship differentiator" title="Express Mode → Designer Mode" subtitle="Start as simply as you want. Go as deep as you need — without switching products." />
          <div className="mt-16 grid md:grid-cols-2 gap-6">
            <motion.div {...fade} className="rounded-3xl border border-slate-200 p-8 bg-gradient-to-b from-[#2962FF]/5 to-transparent">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#2962FF]/10">
                <Zap className="h-5 w-5 text-[#2962FF]" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">Express Mode</h3>
              <p className="mt-2 text-slate-600 text-sm">For founders, marketers and non-designers who need professional content instantly.</p>
              <div className="mt-6 space-y-3">
                {["Prompt", "Generate", "Publish"].map((s) => (
                  <div key={s} className="flex items-center gap-3 text-sm font-medium text-slate-700">
                    <Check className="h-4 w-4 text-[#2962FF]" /> {s}
                  </div>
                ))}
              </div>
            </motion.div>
            <motion.div {...fade} transition={{ duration: 0.55, delay: 0.1 }} className="rounded-3xl border border-slate-200 p-8 bg-gradient-to-b from-[#6A48FF]/5 to-transparent">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#6A48FF]/10">
                <Palette className="h-5 w-5 text-[#6A48FF]" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">Designer Mode</h3>
              <p className="mt-2 text-slate-600 text-sm">For designers and agencies who need detailed creative control on the same canvas.</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {["Canvas", "Layers", "Typography", "Images", "Layouts", "Brand"].map((s) => (
                  <div key={s} className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#6A48FF]" /> {s}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 5 · HOW IT WORKS */}
      <section id="how" className="py-28 bg-[#F7F8FF] border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading center eyebrow="How it works" title="Three steps from idea to published" />
          <div className="mt-16 grid md:grid-cols-3 gap-6">
            {[
              { icon: FileText, t: "1. Tell CreateEQ", d: "Give it an idea, link, document, product or campaign brief." },
              { icon: Wand2, t: "2. Your AI creative team works", d: "Strategy, writing, imagery, design and brand adaptation." },
              { icon: LayoutGrid, t: "3. Edit, adapt & publish", d: "Use Express Mode or take full control in Designer Mode." },
            ].map((c, i) => {
              const Icon = c.icon;
              return (
                <motion.div key={c.t} {...fade} transition={{ duration: 0.5, delay: i * 0.08 }} className="rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1657]">
                    <Icon className="h-5 w-5 text-[#2962FF]" />
                  </div>
                  <h3 className="mt-6 font-display text-lg font-bold text-slate-900">{c.t}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{c.d}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6 · AGENTIC CREATIVE TEAM + PLATFORM ADAPTATION */}
      <section className="py-28">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading eyebrow="Under the hood" title="Your agentic AI creative team" subtitle="CreateEQ behaves like a full creative team — not a single prompt response." />
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: FileText, t: "Brief Interpreter" }, { icon: Layers, t: "Content Strategist" },
              { icon: Wand2, t: "Copywriter" }, { icon: Palette, t: "Creative Director" },
              { icon: ImageIcon, t: "Image Director" }, { icon: LayoutGrid, t: "Layout Designer" },
              { icon: Check, t: "Brand Guardian" }, { icon: Globe, t: "Platform Optimizer" },
            ].map((a, i) => {
              const Icon = a.icon;
              return (
                <motion.div key={a.t} {...fade} transition={{ duration: 0.4, delay: i * 0.04 }} className="rounded-2xl border border-slate-200 p-5 hover:shadow-md hover:border-[#B7C2FF] transition-all">
                  <Icon className="h-5 w-5 text-[#4E59FF]" />
                  <p className="mt-3 font-semibold text-sm text-slate-900">{a.t}</p>
                </motion.div>
              );
            })}
          </div>
          <motion.div {...fade} className="mt-14 rounded-3xl border border-slate-200 bg-[#F7F8FF] p-8 flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-md">
              <h3 className="font-display text-xl font-bold text-slate-900">Genuine platform adaptation</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">Not just resizing — CreateEQ rethinks hook, length, tone, CTA and hashtags for each platform's culture.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const Icon = p.icon;
                return <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"><Icon className="h-3.5 w-3.5" /> {p.label}</span>;
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* 7 · PRICING */}
      <section id="pricing" className="py-28 bg-[#F7F8FF] border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading center eyebrow="Pricing" title="Simple, scalable pricing" subtitle="Start free. Upgrade when your content engine takes off." />
          <div className="mt-16 grid md:grid-cols-3 gap-6 max-w-5xl mx-auto items-start">
            {[
              { name: "Free", price: "$0", desc: "Experience the core magic.", features: ["Limited carousels & posts", "1 Brand Kit", "Standard export"], cta: "Create Free" },
              { name: "Pro", price: "$29", desc: "For serious creators.", features: ["Unlimited generations", "Campaign Studio", "High-res image packs", "Designer Mode"], cta: "Start Pro", featured: true },
              { name: "Agency", price: "$99", desc: "For teams & agencies.", features: ["Everything in Pro", "Multiple brands", "Team collaboration", "Approvals & roles"], cta: "Start Agency" },
            ].map((p) => (
              <motion.div key={p.name} {...fade} className={`rounded-3xl p-8 border ${p.featured ? "border-[#2962FF] bg-white shadow-xl ring-1 ring-[#2962FF]/20 md:-mt-3 md:mb-3" : "border-slate-200 bg-white"}`}>
                {p.featured && <span className="inline-block mb-3 rounded-full bg-[#F2AE4A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B1657]">Most popular</span>}
                <h3 className="font-display text-xl font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{p.desc}</p>
                <p className="mt-5 font-display text-4xl font-extrabold text-slate-900">{p.price}<span className="text-base font-medium text-slate-400">/mo</span></p>
                <ul className="mt-6 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-700"><Check className="h-4 w-4 text-[#2962FF] shrink-0" /> {f}</li>
                  ))}
                </ul>
                <button data-testid={`pricing-${p.name.toLowerCase()}-btn`} onClick={() => navigate("/pricing")} className={`mt-8 w-full rounded-full px-5 py-3 text-sm font-semibold transition-colors ${p.featured ? "bg-[#2962FF] text-white hover:bg-[#1D50E0]" : "bg-[#0B1657] text-white hover:bg-[#16245C]"}`}>
                  {p.cta}
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 · FAQ */}
      <section className="py-28">
        <div className="max-w-3xl mx-auto px-6">
          <SectionHeading center eyebrow="FAQ" title="Frequently asked" />
          <Accordion type="single" collapsible className="mt-12">
            {[
              { q: "Is CreateEQ just another AI carousel generator?", a: "No. CreateEQ is an agentic AI content and creative studio. It turns one brief into a complete multi-platform campaign — strategy, copy, imagery, design, brand adaptation and publishing." },
              { q: "Do I need to be a designer?", a: "Not at all. Express Mode creates professional, branded content automatically. When you want more control, Designer Mode is one click away." },
              { q: "Which platforms are supported?", a: "LinkedIn, Instagram, Facebook, X, Threads, TikTok, Pinterest and YouTube Community — with genuine content adaptation per platform, not just resizing." },
              { q: "Can I use my own brand?", a: "Yes. Save Brand Kits with your colors, tone of voice, tagline and rules, and CreateEQ applies them across every asset." },
            ].map((f, i) => (
              <AccordionItem key={i} value={`faq-${i}`} data-testid={`faq-item-${i}`}>
                <AccordionTrigger className="text-left font-semibold text-slate-900">{f.q}</AccordionTrigger>
                <AccordionContent className="text-slate-600">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* 9 · FINAL CTA */}
      <section className="pb-28">
        <div className="max-w-5xl mx-auto px-6">
          <div className="rounded-3xl bg-[#0B1657] p-14 text-center relative overflow-hidden">
            <div className="ceq-grid-bg absolute inset-0 opacity-[0.06]" />
            <div className="relative">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">One Idea. Every Platform.</h2>
              <p className="mt-4 text-white/70 max-w-xl mx-auto">Create professional social content with an agentic AI creative team — strategy, copy, imagery and design in one workspace.</p>
              <button data-testid="final-cta-btn" onClick={() => navigate("/login")} className="mt-9 inline-flex items-center gap-2 cta-primary px-8 py-3.5 text-sm font-semibold">
                Create Free <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-[#0B1657] flex items-center justify-center"><Sparkles className="h-4 w-4 text-[#2962FF]" /></div>
            <span className="font-display font-bold text-slate-900">CreateEQ</span>
            <span className="text-slate-400">by Innoira Agentic Suite</span>
          </div>
          <p>© 2026 CreateEQ. One Idea. Every Platform.</p>
        </div>
      </footer>
    </div>
  );
}
