import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Sparkles, Check, Loader2, ArrowRight, ChevronRight, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { PLATFORMS, GOALS, ASSET_TYPES } from "@/lib/constants";
import { useJob } from "@/lib/useJob";

const PIPELINE = [
  "Brief", "Strategy", "Story", "Copy", "Creative Direction",
  "Design", "Brand", "Platform Adaptation", "Review",
];

const OUTPUTS = [
  "Campaign strategy", "Target audience", "Content pillars", "Key messages & hooks",
  "Platform posts & carousels", "Captions & hashtags", "Publishing calendar",
  "A/B variations", "AI campaign imagery",
];

export default function CampaignStudio() {
  const navigate = useNavigate();
  const [brief, setBrief] = useState("");
  const [goal, setGoal] = useState("Awareness");
  const [platforms, setPlatforms] = useState(["LinkedIn", "Instagram", "X"]);
  const [assetTypes, setAssetTypes] = useState(["LinkedIn carousel", "LinkedIn posts", "Instagram posts", "X posts"]);
  const [outputs, setOutputs] = useState(OUTPUTS.filter((o) => o !== "A/B variations" && o !== "AI campaign imagery"));
  const [brandId, setBrandId] = useState(null);
  const [brands, setBrands] = useState([]);
  const job = useJob();

  useEffect(() => { api.get("/brands").then((r) => setBrands(r.data)).catch(() => {}); }, []);

  const togglePlatform = (id) =>
    setPlatforms((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleAsset = (a) =>
    setAssetTypes((s) => (s.includes(a) ? s.filter((x) => x !== a) : [...s, a]));
  const toggleOutput = (o) =>
    setOutputs((s) => (s.includes(o) ? s.filter((x) => x !== o) : [...s, o]));

  const generate = () => {
    if (!brief.trim()) return toast.error("Add a brief to generate a campaign");
    if (!platforms.length) return toast.error("Select at least one platform");
    job.start("campaign-generate", { brief, goal, platforms, brand_id: brandId, asset_types: assetTypes, outputs }, {
      onDone: (res) => { toast.success("Your campaign is ready!"); navigate(`/projects/${res.project_id}`); },
      onError: (e) => toast.error(e || "Campaign generation failed"),
    });
  };

  const generating = job.status === "queued" || job.status === "running";
  const failed = job.status === "failed";
  const stage = Math.round((job.progress / 100) * (PIPELINE.length - 1));

  if (generating || failed) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="w-full max-w-lg">
          <div className="text-center">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1657]">
              {failed ? <RefreshCw className="h-7 w-7 text-[#2962FF]" /> : <Loader2 className="h-7 w-7 text-[#2962FF] animate-spin" />}
            </div>
            <h2 className="mt-6 font-display text-2xl font-bold text-slate-900">{failed ? "Campaign generation failed" : "Building your campaign"}</h2>
            <p className="mt-2 text-sm text-slate-500">{failed ? job.error : (job.stage || "Your AI creative team is orchestrating every asset.")}</p>
            {failed && (
              <button data-testid="campaign-retry" onClick={() => job.retry({ onDone: (res) => navigate(`/projects/${res.project_id}`), onError: (e) => toast.error(e) })} className="mt-5 inline-flex items-center gap-2 cta-primary px-6 py-3 text-sm font-semibold">
                <RefreshCw className="h-4 w-4" /> Retry
              </button>
            )}
          </div>
          {!failed && (
          <div className="mt-8 space-y-2">
            {PIPELINE.map((s, i) => (
              <div key={s} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${i <= stage ? "border-[#2962FF]/30 bg-[#2962FF]/5" : "border-slate-200"}`}>
                <div className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${i < stage ? "bg-[#2962FF]" : i === stage ? "bg-[#2962FF]/20" : "bg-slate-100"}`}>
                  {i < stage ? <Check className="h-3.5 w-3.5 text-white" /> : i === stage ? <Loader2 className="h-3.5 w-3.5 text-[#2962FF] animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
                </div>
                <span className={`text-sm font-medium ${i <= stage ? "text-slate-900" : "text-slate-400"}`}>{s}</span>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]">
        <Sparkles className="h-4 w-4" /> Campaign Studio
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">One Brief → Complete Campaign</h1>
      <p className="mt-2 text-slate-600">Give CreateEQ one brief and let your AI creative team build an entire multi-platform campaign.</p>

      {/* Pipeline preview */}
      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4">
        {PIPELINE.map((s, i) => (
          <React.Fragment key={s}>
            <span className="text-xs font-semibold text-slate-500">{s}</span>
            {i < PIPELINE.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-slate-300" />}
          </React.Fragment>
        ))}
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="text-xs font-semibold text-[#2962FF]">Publish</span>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-8">
        <div>
          <label className="text-sm font-semibold text-slate-900">Your brief</label>
          <textarea
            data-testid="campaign-brief-input"
            value={brief} onChange={(e) => setBrief(e.target.value)} rows={4}
            placeholder="Paste an idea, product description, campaign objective or article. e.g. Launch campaign for our new AI-powered fraud detection product targeting banking leaders."
            className="mt-2 w-full rounded-xl border border-slate-200 p-4 text-sm outline-none focus:border-[#2962FF] resize-none"
          />
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-900">What should CreateEQ generate?</label>
          <p className="text-xs text-slate-500 mt-0.5">Pick the campaign outputs you want in this package.</p>
          <div className="mt-2 flex flex-wrap gap-2" data-testid="campaign-outputs">
            {OUTPUTS.map((o) => {
              const on = outputs.includes(o);
              return (
                <button key={o} data-testid={`campaign-output-${o.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "")}`} onClick={() => toggleOutput(o)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${on ? "border-[#6A48FF] bg-[#6A48FF]/5 text-[#6A48FF]" : "border-slate-200 text-slate-500"}`}>
                  {on && <Check className="h-3 w-3 inline mr-1" />}{o}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-900">Goal</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button key={g} data-testid={`campaign-goal-${g.toLowerCase().replace(/ /g, "-")}`} onClick={() => setGoal(g)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${goal === g ? "border-[#6A48FF] bg-[#6A48FF]/5 text-[#6A48FF]" : "border-slate-200 text-slate-600"}`}>{g}</button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-900">Platforms</label>
          <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PLATFORMS.map((p) => {
              const Icon = p.icon; const on = platforms.includes(p.id);
              return (
                <button key={p.id} data-testid={`campaign-platform-${p.id.toLowerCase()}`} onClick={() => togglePlatform(p.id)} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-xs font-medium transition-colors ${on ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>
                  <Icon className="h-4 w-4" /> {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-900">Assets to generate</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {ASSET_TYPES.map((a) => {
              const on = assetTypes.includes(a);
              return (
                <button key={a} data-testid={`campaign-asset-${a.toLowerCase().replace(/ /g, "-")}`} onClick={() => toggleAsset(a)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${on ? "border-[#4E59FF] bg-[#4E59FF]/5 text-[#4E59FF]" : "border-slate-200 text-slate-500"}`}>
                  {on && <Check className="h-3 w-3 inline mr-1" />}{a}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-900">Brand</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button data-testid="campaign-brand-none" onClick={() => setBrandId(null)} className={`rounded-lg border px-4 py-2 text-sm font-medium ${brandId === null ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>No Brand</button>
            {brands.map((b) => (
              <button key={b.id} data-testid={`campaign-brand-${b.id}`} onClick={() => setBrandId(b.id)} className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${brandId === b.id ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: b.primary_color }} /> {b.name}
              </button>
            ))}
          </div>
        </div>

        <button data-testid="campaign-generate-btn" onClick={generate} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#6A48FF] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#5A38E6] transition-colors">
          <Sparkles className="h-4 w-4" /> Generate Complete Campaign <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
