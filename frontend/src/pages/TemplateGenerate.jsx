import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Sparkles, Loader2, ArrowRight, Check, Wand2 } from "lucide-react";
import api from "@/lib/api";
import { PLATFORMS, GOALS } from "@/lib/constants";

const STAGES = ["Normalizing your brief", "Building content strategy", "Structuring the copy",
  "Planning the layout", "Directing the imagery", "Applying your brand", "Rendering preview"];
const STYLES = ["Modern SaaS", "Premium Launch", "Editorial", "Bold", "Minimal", "Data Editorial", "Storytelling Cinematic"];

export default function TemplateGenerate() {
  const navigate = useNavigate();
  const [f, setF] = useState({
    industry: "", subindustry: "", topic: "", campaign_goal: "Awareness", audience: "",
    platform: "LinkedIn", format: "Carousel", style: "Modern SaaS", slides: 7, language: "en", cta: "", brand_id: null, brief: "",
  });
  const [industries, setIndustries] = useState([]);
  const [brands, setBrands] = useState([]);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    api.get("/templates/meta/filters").then((r) => setIndustries(r.data.industries || [])).catch(() => {});
    api.get("/brands").then((r) => setBrands(r.data)).catch(() => {});
  }, []);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const generate = async () => {
    if (!f.industry) return toast.error("Choose an industry");
    if (f.topic.trim().length < 3) return toast.error("Describe your product / topic");
    setBusy(true); setStage(0);
    const timer = setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), 2200);
    try {
      const r = await api.post("/templates/generate", { ...f, slides: Number(f.slides) });
      clearInterval(timer);
      toast.success("Your template is ready!");
      navigate(`/projects/${r.data.id}`);
    } catch (e) {
      clearInterval(timer); setBusy(false);
      toast.error(e?.response?.data?.detail || "Generation failed");
    }
  };

  if (busy) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "var(--ceq-grad-cta)" }}>
            <Wand2 className="h-7 w-7 text-white" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold text-[#0B1657]">Creating a template for {f.industry}</h2>
          <div className="mt-8 space-y-3 text-left">
            {STAGES.map((s, i) => (
              <div key={s} className="flex items-center gap-3">
                <div className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${i < stage ? "bg-[#2962FF]" : i === stage ? "bg-[#2962FF]/20" : "bg-slate-100"}`}>
                  {i < stage ? <Check className="h-3.5 w-3.5 text-white" /> : i === stage ? <Loader2 className="h-3.5 w-3.5 text-[#2962FF] animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
                </div>
                <span className={`text-sm ${i <= stage ? "text-[#0B1657] font-medium" : "text-[#6E7492]"}`}>{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const input = "w-full rounded-xl border border-[#B7C2FF] px-3 py-2.5 text-sm outline-none focus:border-[#2962FF] bg-white";

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF]">
        <Sparkles className="h-4 w-4" /> CreateEQ AI
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0B1657]">Create a template for my industry</h1>
      <p className="mt-2 text-[#6E7492]">Describe your business and CreateEQ builds an original, editable, on-brand creative.</p>

      <div className="mt-6 ceq-card rounded-2xl p-6 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Industry *</label>
          <select data-testid="gen-industry" value={f.industry} onChange={set("industry")} className={`mt-1 ${input}`}>
            <option value="">Select industry</option>
            {industries.map((i) => <option key={i}>{i}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Subindustry</label>
          <input data-testid="gen-subindustry" value={f.subindustry} onChange={set("subindustry")} className={`mt-1 ${input}`} placeholder="e.g. Retail Banking" />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-[#0B1657]">Product / service / topic *</label>
          <input data-testid="gen-topic" value={f.topic} onChange={set("topic")} className={`mt-1 ${input}`} placeholder="e.g. New instant-savings account with 5% APY" />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Campaign goal</label>
          <select data-testid="gen-goal" value={f.campaign_goal} onChange={set("campaign_goal")} className={`mt-1 ${input}`}>
            {GOALS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Audience</label>
          <input data-testid="gen-audience" value={f.audience} onChange={set("audience")} className={`mt-1 ${input}`} placeholder="e.g. Young professionals" />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Platform</label>
          <select data-testid="gen-platform" value={f.platform} onChange={set("platform")} className={`mt-1 ${input}`}>
            {PLATFORMS.map((p) => <option key={p.id}>{p.id}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Format</label>
          <select data-testid="gen-format" value={f.format} onChange={set("format")} className={`mt-1 ${input}`}>
            <option>Carousel</option><option>Single Post</option><option>Infographic Carousel</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Style</label>
          <select data-testid="gen-style" value={f.style} onChange={set("style")} className={`mt-1 ${input}`}>
            {STYLES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Slides</label>
          <input data-testid="gen-slides" type="number" min={1} max={12} value={f.slides} onChange={set("slides")} className={`mt-1 ${input}`} />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">Language</label>
          <select data-testid="gen-language" value={f.language} onChange={set("language")} className={`mt-1 ${input}`}>
            <option value="en">English</option><option value="ar">Arabic (RTL)</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#0B1657]">CTA</label>
          <input data-testid="gen-cta" value={f.cta} onChange={set("cta")} className={`mt-1 ${input}`} placeholder="e.g. Open Account" />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-[#0B1657]">Brand kit</label>
          <div className="mt-1 flex flex-wrap gap-2">
            <button onClick={() => set("brand_id")(null)} className={`rounded-lg border px-3 py-2 text-sm ${f.brand_id === null ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>None</button>
            {brands.map((b) => (
              <button key={b.id} onClick={() => set("brand_id")(b.id)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${f.brand_id === b.id ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: b.primary_color }} /> {b.name}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-[#0B1657]">Supporting brief (optional)</label>
          <textarea data-testid="gen-brief" value={f.brief} onChange={set("brief")} rows={3} className={`mt-1 ${input} resize-none`} placeholder="Any extra context, product details or must-mention points…" />
        </div>
      </div>

      <button data-testid="gen-submit" onClick={generate} className="mt-6 w-full inline-flex items-center justify-center gap-2 cta-primary px-6 py-3.5 text-sm font-semibold">
        <Sparkles className="h-4 w-4" /> Generate Template <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
