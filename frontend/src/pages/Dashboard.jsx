import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Megaphone, Layers, FileText, Image as ImageIcon, BarChart3, Repeat,
  Globe, LayoutTemplate, ArrowRight, Sparkles, FolderKanban,
} from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const QUICK = [
  { t: "Complete Campaign", d: "One brief → every platform", icon: Megaphone, to: "/campaign-studio", accent: "#6A48FF" },
  { t: "Carousel", d: "Educational, story, listicle", icon: Layers, to: "/create?format=carousel", accent: "#2962FF" },
  { t: "Single Post", d: "Announcement, quote, promo", icon: FileText, to: "/create?format=post", accent: "#4E59FF" },
  { t: "AI Image", d: "Social imagery & visuals", icon: ImageIcon, to: "/image-studio", accent: "#6A48FF" },
  { t: "Infographic", d: "Turn data into visuals", icon: BarChart3, to: "/create?format=carousel", accent: "#2962FF" },
  { t: "Repurpose", d: "PDF, article → content", icon: Repeat, to: "/repurpose", accent: "#4E59FF" },
  { t: "Create From URL", d: "Webpage → campaign", icon: Globe, to: "/repurpose", accent: "#6A48FF" },
  { t: "Start From Template", d: "Industry-ready designs", icon: LayoutTemplate, to: "/templates", accent: "#6A48FF" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [projects, setProjects] = useState([]);
  const [usage, setUsage] = useState({ campaigns: 0, contentAssets: 0, aiImages: 0, brands: 0, hoursSaved: 0 });

  useEffect(() => {
    api.get("/projects").then((r) => setProjects(r.data.slice(0, 6))).catch(() => {});
    api.get("/billing/usage").then((r) => setUsage(r.data)).catch(() => {});
  }, []);

  const go = () => {
    if (!prompt.trim()) return navigate("/create");
    navigate(`/create?idea=${encodeURIComponent(prompt)}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <p className="text-sm text-slate-500">Welcome back, {user?.name?.split(" ")[0]}</p>
      <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-slate-900">What would you like to create today?</h1>

      {/* Magic create */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex items-center gap-3 px-4">
          <Sparkles className="h-5 w-5 text-[#2962FF] shrink-0" />
          <input
            data-testid="magic-create-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && go()}
            placeholder="Create a LinkedIn carousel about Agentic AI in banking…"
            className="w-full py-3 text-sm outline-none placeholder:text-slate-400"
          />
        </div>
        <button data-testid="magic-create-btn" onClick={go} className="inline-flex items-center justify-center gap-2 cta-primary px-6 py-3 text-sm font-semibold">
          Create <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* This month — value-based */}
      <div className="mt-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">This month</p>
        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { l: "Campaigns created", v: usage.campaigns },
            { l: "Content assets", v: usage.contentAssets },
            { l: "Hours saved", v: usage.hoursSaved },
            { l: "Brands active", v: usage.brands },
          ].map((s) => (
            <div key={s.l} data-testid={`stat-${s.l.split(" ")[0].toLowerCase()}`} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="font-display text-2xl font-bold text-slate-900">{s.v ?? 0}</p>
              <p className="text-xs text-slate-500">{s.l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recommended next action */}
      {projects.length > 0 && (
        <div className="mt-6 rounded-2xl border border-[#B7C2FF] bg-gradient-to-r from-[#2962FF]/5 to-[#6A48FF]/5 p-5 flex flex-wrap items-center justify-between gap-4" data-testid="recommended-action">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#0B1657] flex items-center justify-center"><Megaphone className="h-5 w-5 text-[#2962FF]" /></div>
            <div>
              <p className="font-semibold text-sm text-slate-900">Turn your latest content into a 7-post campaign</p>
              <p className="text-xs text-slate-500">One brief → strategy, copy, imagery and a publishing calendar.</p>
            </div>
          </div>
          <button data-testid="reco-campaign-btn" onClick={() => navigate("/campaign-studio")} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold">Create Campaign <ArrowRight className="h-4 w-4" /></button>
        </div>
      )}

      {/* Quick actions */}
      <h2 className="mt-10 font-display text-lg font-bold text-slate-900">Quick actions</h2>
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
        {QUICK.map((q, i) => {
          const Icon = q.icon;
          return (
            <motion.button
              key={q.t}
              data-testid={`quick-${q.t.toLowerCase().replace(/ /g, "-")}`}
              onClick={() => navigate(q.to)}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.03 }}
              className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${q.accent}15` }}>
                <Icon className="h-5 w-5" style={{ color: q.accent }} />
              </div>
              <p className="mt-4 font-semibold text-sm text-slate-900">{q.t}</p>
              <p className="mt-1 text-xs text-slate-500">{q.d}</p>
            </motion.button>
          );
        })}
      </div>

      {/* Recent projects */}
      <div className="mt-10 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-slate-900">Recent projects</h2>
        <button data-testid="view-all-projects" onClick={() => navigate("/projects")} className="text-sm font-semibold text-[#2962FF] hover:underline">View all</button>
      </div>
      {projects.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FolderKanban className="h-8 w-8 text-slate-300 mx-auto" />
          <p className="mt-3 text-sm text-slate-500">No projects yet. Create your first piece of content above.</p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <button key={p.id} data-testid={`recent-project-${p.id}`} onClick={() => navigate(`/projects/${p.id}`)} className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-md transition-all">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{p.kind}</span>
                <span className="rounded-full bg-[#2962FF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2962FF]">{p.platform || (p.platforms || []).join(", ")}</span>
              </div>
              <p className="mt-3 font-semibold text-sm text-slate-900 line-clamp-2">{p.title}</p>
              <p className="mt-1 text-xs text-slate-400">{p.status}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
