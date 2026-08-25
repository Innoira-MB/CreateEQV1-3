import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Sparkles, ArrowRight, ArrowLeft, Check, Layers, FileText, Wand2, Loader2,
} from "lucide-react";
import api from "@/lib/api";
import { PLATFORMS, GOALS } from "@/lib/constants";

const STEPS = ["Idea", "Goal", "Platform", "Brand", "Generate"];
const GEN_STAGES = [
  "Understanding your brief", "Building content strategy", "Writing your content",
  "Directing the visuals", "Applying your brand", "Optimizing for platform", "Final quality check",
];

export default function ExpressMode() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [idea, setIdea] = useState(params.get("idea") || "");
  const [format, setFormat] = useState(params.get("format") || "carousel");
  const template = params.get("template") || null;
  const [goal, setGoal] = useState("Let CreateEQ Decide");
  const [platform, setPlatform] = useState("LinkedIn");
  const [brandId, setBrandId] = useState(null);
  const [brands, setBrands] = useState([]);
  const [ratio, setRatio] = useState("4/5");
  const [sizePresets, setSizePresets] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    api.get("/brands").then((r) => setBrands(r.data)).catch(() => {});
    api.get("/design/meta").then((r) => setSizePresets(r.data.sizePresets || [])).catch(() => {});
  }, []);

  const next = () => {
    if (step === 0 && !idea.trim()) return toast.error("Describe your idea first");
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  const generate = async () => {
    setGenerating(true);
    setStageIdx(0);
    const timer = setInterval(() => setStageIdx((i) => Math.min(GEN_STAGES.length - 1, i + 1)), 2200);
    try {
      const res = await api.post("/express/generate", {
        idea, goal, platform, format, brand_id: brandId,
        slide_count: format === "carousel" ? 7 : 1, template, ratio,
      });
      clearInterval(timer);
      toast.success("Your content is ready!");
      navigate(`/projects/${res.data.id}`);
    } catch (e) {
      clearInterval(timer);
      setGenerating(false);
      toast.error(e?.response?.data?.detail || "Generation failed. Please try again.");
    }
  };

  if (generating) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1657]">
            <Loader2 className="h-7 w-7 text-[#2962FF] animate-spin" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold text-slate-900">Your AI creative team is working</h2>
          <p className="mt-2 text-sm text-slate-500">This usually takes under a minute.</p>
          <div className="mt-8 space-y-3 text-left">
            {GEN_STAGES.map((s, i) => (
              <div key={s} className="flex items-center gap-3">
                <div className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${i < stageIdx ? "bg-[#2962FF]" : i === stageIdx ? "bg-[#2962FF]/20" : "bg-slate-100"}`}>
                  {i < stageIdx ? <Check className="h-3.5 w-3.5 text-white" /> : i === stageIdx ? <Loader2 className="h-3.5 w-3.5 text-[#2962FF] animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
                </div>
                <span className={`text-sm ${i <= stageIdx ? "text-slate-900 font-medium" : "text-slate-400"}`}>{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF]">
        <Sparkles className="h-4 w-4" /> Express Mode
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">Create in under 10 minutes</h1>
      {template && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#6A48FF]/10 px-3 py-1.5 text-xs font-semibold text-[#6A48FF]" data-testid="active-template-badge">
          <Sparkles className="h-3.5 w-3.5" /> Template: {template.split("—")[0].trim()}
        </div>
      )}

      {/* Progress */}
      <div className="mt-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            <div className={`flex items-center gap-2 ${i <= step ? "text-slate-900" : "text-slate-400"}`}>
              <div className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold ${i < step ? "bg-[#2962FF] text-white" : i === step ? "bg-[#0B1657] text-white" : "bg-slate-100 text-slate-400"}`}>
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <span className="text-xs font-semibold hidden sm:block">{s}</span>
            </div>
            {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 ${i < step ? "bg-[#2962FF]" : "bg-slate-200"}`} />}
          </React.Fragment>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 min-h-[320px]">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            {step === 0 && (
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">What do you want to create?</h2>
                <p className="mt-1 text-sm text-slate-500">Describe your idea, campaign, product or content.</p>
                <div className="mt-4 flex gap-2">
                  {[{ id: "carousel", label: "Carousel", icon: Layers }, { id: "post", label: "Single Post", icon: FileText }].map((f) => {
                    const Icon = f.icon;
                    return (
                      <button key={f.id} data-testid={`format-${f.id}`} onClick={() => setFormat(f.id)} className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${format === f.id ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>
                        <Icon className="h-4 w-4" /> {f.label}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  data-testid="express-idea-input"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  rows={5}
                  placeholder="e.g. How Agentic AI improves banking operations — for a fintech audience on LinkedIn"
                  className="mt-4 w-full rounded-xl border border-slate-200 p-4 text-sm outline-none focus:border-[#2962FF] resize-none"
                />
              </div>
            )}
            {step === 1 && (
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">What is your goal?</h2>
                <p className="mt-1 text-sm text-slate-500">This shapes the strategy and copy.</p>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {["Let CreateEQ Decide", ...GOALS].map((g) => (
                    <button key={g} data-testid={`goal-${g.toLowerCase().replace(/ /g, "-")}`} onClick={() => setGoal(g)} className={`rounded-lg border px-3 py-2.5 text-sm font-medium text-left transition-colors ${goal === g ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {step === 2 && (
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Where will you publish?</h2>
                <p className="mt-1 text-sm text-slate-500">Content is adapted to this platform.</p>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PLATFORMS.map((p) => {
                    const Icon = p.icon;
                    return (
                      <button key={p.id} data-testid={`platform-${p.id.toLowerCase()}`} onClick={() => setPlatform(p.id)} className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-xs font-medium transition-colors ${platform === p.id ? "border-[#2962FF] bg-[#2962FF]/5 text-[#2962FF]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                        <Icon className="h-5 w-5" /> {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-slate-900">Choose a size</h3>
                  <p className="mt-0.5 text-xs text-slate-500">Pick the format that fits your business goal.</p>
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {sizePresets.map((s) => (
                      <button key={s.id} data-testid={`size-${s.id}`} onClick={() => setRatio(s.ratio)} className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${ratio === s.ratio ? "border-[#2962FF] bg-[#2962FF]/5" : "border-slate-200 hover:border-slate-300"}`}>
                        <span className={`text-xs font-semibold ${ratio === s.ratio ? "text-[#2962FF]" : "text-slate-700"}`}>{s.label}</span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">{s.platforms.slice(0, 3).join(", ")}</span>
                      </button>
                    ))}
                  </div>
                  {sizePresets.find((s) => s.ratio === ratio) && (
                    <p className="mt-2 text-[11px] text-[#2962FF]" data-testid="express-size-hint">💡 {sizePresets.find((s) => s.ratio === ratio).rec}</p>
                  )}
                </div>
              </div>
            )}
            {step === 3 && (
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Select brand</h2>
                <p className="mt-1 text-sm text-slate-500">Apply your brand voice and colors — or continue without one.</p>
                <div className="mt-4 space-y-2">
                  <button data-testid="brand-none" onClick={() => setBrandId(null)} className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${brandId === null ? "border-[#2962FF] bg-[#2962FF]/5" : "border-slate-200"}`}>
                    No Brand {brandId === null && <Check className="h-4 w-4 text-[#2962FF]" />}
                  </button>
                  {brands.map((b) => (
                    <button key={b.id} data-testid={`brand-${b.id}`} onClick={() => setBrandId(b.id)} className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${brandId === b.id ? "border-[#2962FF] bg-[#2962FF]/5" : "border-slate-200"}`}>
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 rounded-full" style={{ background: b.primary_color }} /> {b.name}
                      </span>
                      {brandId === b.id && <Check className="h-4 w-4 text-[#2962FF]" />}
                    </button>
                  ))}
                  <button data-testid="brand-create-link" onClick={() => navigate("/brand-kits")} className="text-sm font-semibold text-[#2962FF] hover:underline pt-1">+ Create a Brand Kit</button>
                </div>
              </div>
            )}
            {step === 4 && (
              <div className="text-center py-6">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1657]">
                  <Wand2 className="h-7 w-7 text-[#2962FF]" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-slate-900">Ready to generate</h2>
                <div className="mt-4 text-sm text-slate-600 space-y-1">
                  <p><span className="text-slate-400">Format:</span> {format}</p>
                  <p><span className="text-slate-400">Goal:</span> {goal}</p>
                  <p><span className="text-slate-400">Platform:</span> {platform}</p>
                  <p><span className="text-slate-400">Brand:</span> {brands.find((b) => b.id === brandId)?.name || "None"}</p>
                </div>
                <button data-testid="express-generate-btn" onClick={generate} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-8 py-3.5 text-sm font-semibold text-white hover:bg-[#1D50E0] transition-colors">
                  <Sparkles className="h-4 w-4" /> Generate
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {step < 4 && (
        <div className="mt-6 flex items-center justify-between">
          <button data-testid="express-back-btn" onClick={back} disabled={step === 0} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-40 hover:bg-slate-50 transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <button data-testid="express-next-btn" onClick={next} className="inline-flex items-center gap-2 rounded-full bg-[#0B1657] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#16245C] transition-colors">
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
