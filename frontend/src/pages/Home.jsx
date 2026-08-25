import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles, ArrowRight, Zap, Layers, Wand2, Palette, LayoutGrid,
  Users, Check, ChevronRight, FileText, Globe, Image as ImageIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import CarouselViewer from "@/components/CarouselViewer";
import { PLATFORMS } from "@/lib/constants";

const DEMO_SLIDES = [
  { purpose: "hook", headline: "Agentic AI is rewriting banking operations", body: "Not automation. Autonomy. Here's what's changing.", cta: "" },
  { purpose: "context", headline: "From rules to reasoning", body: "Old bots followed scripts. Agents pursue goals and adapt in real time.", cta: "" },
  { purpose: "insight", headline: "3 operations already shifting", body: "Reconciliation, fraud triage, and customer resolution now run agent-first.", cta: "" },
  { purpose: "proof", headline: "Faster, with fewer handoffs", body: "Teams move from queue-clearing to exception-handling and strategy.", cta: "" },
  { purpose: "cta", headline: "Ready to move first?", body: "Start with one workflow. Prove it. Then scale.", cta: "Follow for more" },
];

const PIPELINE = ["Idea", "Strategy", "Copy", "Design", "Images", "Brand", "Publish"];

const fade = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.5 } };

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
          <a href="#campaign" className="hover:text-slate-900 transition-colors">Campaign</a>
          <a href="#modes" className="hover:text-slate-900 transition-colors">Express → Designer</a>
          <a href="#how" className="hover:text-slate-900 transition-colors">How it works</a>
          <a href="#pricing" className="hover:text-slate-900 transition-colors">Pricing</a>
        </nav>
        <div className="flex items-center gap-3">
          <button data-testid="header-login-btn" onClick={() => navigate("/login")} className="text-sm font-semibold text-slate-600 hover:text-slate-900 hidden sm:block">
            Log in
          </button>
          <button data-testid="header-create-free-btn" onClick={() => navigate("/login")} className="inline-flex items-center gap-1.5 cta-primary px-5 py-2.5 text-sm font-semibold">
            Create Free <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="bg-white">
      <Header navigate={navigate} />

      {/* HERO */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-40" />
        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#F2AE4A]" /> Agentic AI Content & Creative Studio
            </div>
            <h1 className="mt-6 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] text-slate-900">
              One Brief. One AI Creative Team. <span className="ceq-gradient-text">Every Platform.</span>
            </h1>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-xl">
              Create professional posts, carousels, images and full campaigns in minutes with CreateEQ — your agentic AI content and creative studio.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button data-testid="hero-create-free-btn" onClick={() => navigate("/login")} className="inline-flex items-center gap-2 cta-primary px-7 py-3.5 text-sm font-semibold">
                Create Free <ArrowRight className="h-4 w-4" />
              </button>
              <a href="#how" data-testid="hero-see-action-btn" className="inline-flex items-center gap-2 cta-secondary px-7 py-3.5 text-sm font-semibold">
                See CreateEQ in action
              </a>
            </div>
            <p className="mt-5 text-sm text-slate-400">From idea to publish-ready social content in under 10 minutes.</p>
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

      {/* FLAGSHIP 1 — ONE BRIEF -> COMPLETE CAMPAIGN */}
      <section id="campaign" className="py-24 bg-[#0B1657] text-white relative overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-[0.04]" />
        <div className="relative max-w-7xl mx-auto px-6">
          <motion.div {...fade} className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF]">Flagship differentiator</span>
            <h2 className="mt-4 font-display text-3xl sm:text-4xl font-bold">One Brief → Complete Campaign</h2>
            <p className="mt-4 text-white/70 text-lg leading-relaxed">
              Stop recreating the same campaign for every platform. Give CreateEQ one brief and let your AI creative team build the campaign.
            </p>
          </motion.div>
          <div className="mt-12 flex flex-wrap items-center gap-3">
            {PIPELINE.map((step, i) => (
              <React.Fragment key={step}>
                <motion.div {...fade} transition={{ duration: 0.4, delay: i * 0.05 }} className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold">
                  {step}
                </motion.div>
                {i < PIPELINE.length - 1 && <ChevronRight className="h-4 w-4 text-white/30" />}
              </React.Fragment>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {PLATFORMS.slice(0, 5).map((p) => {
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

      {/* FLAGSHIP 2 — EXPRESS -> DESIGNER */}
      <section id="modes" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div {...fade} className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF]">Flagship differentiator</span>
            <h2 className="mt-4 font-display text-3xl sm:text-4xl font-bold text-slate-900">Express Mode → Designer Mode</h2>
            <p className="mt-4 text-slate-600 text-lg">Start as simply as you want. Go as deep as you need.</p>
          </motion.div>
          <div className="mt-14 grid md:grid-cols-2 gap-6">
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
            <motion.div {...fade} transition={{ duration: 0.5, delay: 0.1 }} className="rounded-3xl border border-slate-200 p-8 bg-gradient-to-b from-[#6A48FF]/5 to-transparent">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#6A48FF]/10">
                <Palette className="h-5 w-5 text-[#6A48FF]" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">Designer Mode</h3>
              <p className="mt-2 text-slate-600 text-sm">For designers and agencies who need detailed creative control — without switching products.</p>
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

      {/* HOW IT WORKS */}
      <section id="how" className="py-24 bg-[#F7F8FF]">
        <div className="max-w-7xl mx-auto px-6">
          <motion.h2 {...fade} className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-center">How it works</motion.h2>
          <div className="mt-14 grid md:grid-cols-3 gap-6">
            {[
              { icon: FileText, t: "1. Tell CreateEQ", d: "Give it an idea, link, document, product or campaign brief." },
              { icon: Wand2, t: "2. Your AI creative team gets to work", d: "Strategy, writing, imagery, design and brand adaptation." },
              { icon: LayoutGrid, t: "3. Edit, adapt & publish", d: "Use Express Mode or take complete control in Designer Mode." },
            ].map((c, i) => {
              const Icon = c.icon;
              return (
                <motion.div key={c.t} {...fade} transition={{ duration: 0.5, delay: i * 0.08 }} className="rounded-2xl bg-white border border-slate-200 p-7 shadow-sm">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1657]">
                    <Icon className="h-5 w-5 text-[#2962FF]" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-slate-900">{c.t}</h3>
                  <p className="mt-2 text-sm text-slate-600">{c.d}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI CREATIVE TEAM */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div {...fade} className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">Your agentic AI creative team</h2>
            <p className="mt-4 text-slate-600 text-lg">CreateEQ behaves like a full creative team — not a single prompt response.</p>
          </motion.div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: FileText, t: "Brief Interpreter" }, { icon: Layers, t: "Content Strategist" },
              { icon: Wand2, t: "Copywriter" }, { icon: Palette, t: "Creative Director" },
              { icon: ImageIcon, t: "Image Director" }, { icon: LayoutGrid, t: "Layout Designer" },
              { icon: Check, t: "Brand Guardian" }, { icon: Globe, t: "Platform Optimizer" },
            ].map((a, i) => {
              const Icon = a.icon;
              return (
                <motion.div key={a.t} {...fade} transition={{ duration: 0.4, delay: i * 0.04 }} className="rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
                  <Icon className="h-5 w-5 text-[#4E59FF]" />
                  <p className="mt-3 font-semibold text-sm text-slate-900">{a.t}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-24 bg-[#F7F8FF]">
        <div className="max-w-7xl mx-auto px-6">
          <motion.h2 {...fade} className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-center">Simple, scalable pricing</motion.h2>
          <div className="mt-14 grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              { name: "Free", price: "$0", desc: "Experience the core magic.", features: ["Limited carousels & posts", "1 Brand Kit", "Standard export"], cta: "Create Free" },
              { name: "Pro", price: "$29", desc: "For serious creators.", features: ["Unlimited generations", "Campaign Studio", "High-res export", "Designer Mode"], cta: "Start Pro", featured: true },
              { name: "Agency", price: "$99", desc: "For teams & agencies.", features: ["Everything in Pro", "Multiple brands", "Team collaboration", "Approvals & roles"], cta: "Start Agency" },
            ].map((p) => (
              <motion.div key={p.name} {...fade} className={`rounded-3xl p-8 border ${p.featured ? "border-[#2962FF] bg-white shadow-xl ring-1 ring-[#2962FF]/20" : "border-slate-200 bg-white"}`}>
                {p.featured && <span className="inline-block mb-3 rounded-full bg-[#F2AE4A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B1657]">Most popular</span>}
                <h3 className="font-display text-xl font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{p.desc}</p>
                <p className="mt-4 font-display text-4xl font-extrabold text-slate-900">{p.price}<span className="text-base font-medium text-slate-400">/mo</span></p>
                <ul className="mt-6 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-700"><Check className="h-4 w-4 text-[#2962FF]" /> {f}</li>
                  ))}
                </ul>
                <button data-testid={`pricing-${p.name.toLowerCase()}-btn`} onClick={() => navigate("/login")} className={`mt-8 w-full rounded-full px-5 py-3 text-sm font-semibold transition-colors ${p.featured ? "bg-[#2962FF] text-white hover:bg-[#1D50E0]" : "bg-[#0B1657] text-white hover:bg-[#16245C]"}`}>
                  {p.cta}
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-24">
        <div className="max-w-3xl mx-auto px-6">
          <motion.h2 {...fade} className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-center">Frequently asked</motion.h2>
          <Accordion type="single" collapsible className="mt-10">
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

      {/* FINAL CTA */}
      <section className="pb-24">
        <div className="max-w-5xl mx-auto px-6">
          <div className="rounded-3xl bg-[#0B1657] p-12 text-center relative overflow-hidden">
            <div className="ceq-grid-bg absolute inset-0 opacity-[0.05]" />
            <div className="relative">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">One Idea. Every Platform.</h2>
              <p className="mt-4 text-white/70 max-w-xl mx-auto">Create professional social content with an agentic AI creative team — strategy, copy, imagery and design in one workspace.</p>
              <button data-testid="final-cta-btn" onClick={() => navigate("/login")} className="mt-8 inline-flex items-center gap-2 cta-primary px-8 py-3.5 text-sm font-semibold">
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
