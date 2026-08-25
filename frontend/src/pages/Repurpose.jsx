import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Repeat, Upload, Link2, Type, FileText, Loader2, Sparkles, ArrowRight, Layers, Megaphone, Check,
} from "lucide-react";
import { API } from "@/lib/api";
import api from "@/lib/api";
import { PLATFORMS, GOALS } from "@/lib/constants";

const SOURCES = [
  { id: "file", label: "Upload file", icon: Upload, hint: "PDF, DOCX or TXT" },
  { id: "url", label: "From URL", icon: Link2, hint: "Article, blog or webpage" },
  { id: "text", label: "Paste text", icon: Type, hint: "Any long-form content" },
];

const STAGES = ["Reading your source", "Extracting the key ideas", "Building the strategy", "Writing your content", "Applying your brand", "Final quality check"];

export default function Repurpose() {
  const navigate = useNavigate();
  const [source, setSource] = useState("file");
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [output, setOutput] = useState("carousel");
  const [platform, setPlatform] = useState("LinkedIn");
  const [platforms, setPlatforms] = useState(["LinkedIn", "Instagram", "X"]);
  const [goal, setGoal] = useState("Awareness");
  const [brandId, setBrandId] = useState(null);
  const [brands, setBrands] = useState([]);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);

  useEffect(() => { api.get("/brands").then((r) => setBrands(r.data)).catch(() => {}); }, []);

  const togglePlatform = (id) => setPlatforms((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async () => {
    if (source === "file" && !file) return toast.error("Choose a file to repurpose");
    if (source === "url" && !url.trim()) return toast.error("Paste a URL");
    if (source === "text" && text.trim().length < 40) return toast.error("Paste more content (min 40 characters)");

    setBusy(true); setStage(0);
    const timer = setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), 2500);
    const fd = new FormData();
    fd.append("target", output);
    fd.append("platform", platform);
    fd.append("platforms", platforms.join(","));
    fd.append("goal", goal);
    if (brandId) fd.append("brand_id", brandId);
    if (source === "file") fd.append("file", file);
    if (source === "url") fd.append("url", url);
    if (source === "text") fd.append("text", text);

    try {
      const res = await api.post("/repurpose", fd, { headers: { "Content-Type": "multipart/form-data" } });
      clearInterval(timer);
      toast.success("Repurposed content ready!");
      navigate(`/projects/${res.data.id}`);
    } catch (e) {
      clearInterval(timer); setBusy(false);
      toast.error(e?.response?.data?.detail || "Repurpose failed. Try another source.");
    }
  };

  if (busy) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "var(--ceq-grad-cta)" }}>
            <Repeat className="h-7 w-7 text-white" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold text-[#0B1657]">Repurposing your source</h2>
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

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF]">
        <Repeat className="h-4 w-4" /> Repurpose Engine
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0B1657]">Turn anything into social content</h1>
      <p className="mt-2 text-[#6E7492]">Drop a PDF, article or webpage and instantly get a carousel or a full campaign.</p>

      <div className="mt-6 ceq-card rounded-2xl p-6 space-y-7">
        <div className="grid grid-cols-3 gap-2">
          {SOURCES.map((s) => {
            const Icon = s.icon; const on = source === s.id;
            return (
              <button key={s.id} data-testid={`source-${s.id}`} onClick={() => setSource(s.id)} className={`rounded-xl border px-3 py-4 text-center transition-colors ${on ? "border-[#2962FF] bg-[#2962FF]/6" : "border-[#B7C2FF] hover:border-[#8FA0FF]"}`}>
                <Icon className={`h-5 w-5 mx-auto ${on ? "text-[#2962FF]" : "text-[#6E7492]"}`} />
                <p className={`mt-2 text-xs font-semibold ${on ? "text-[#2962FF]" : "text-[#0B1657]"}`}>{s.label}</p>
                <p className="text-[10px] text-[#6E7492]">{s.hint}</p>
              </button>
            );
          })}
        </div>

        {source === "file" && (
          <label data-testid="repurpose-file-drop" className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#B7C2FF] bg-[#F7F8FF] p-8 cursor-pointer hover:border-[#2962FF] transition-colors">
            <FileText className="h-8 w-8 text-[#6A48FF]" />
            <p className="mt-3 text-sm font-medium text-[#0B1657]">{file ? file.name : "Click to choose a PDF, DOCX or TXT"}</p>
            <input type="file" accept=".pdf,.docx,.txt" className="hidden" data-testid="repurpose-file-input" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
        )}
        {source === "url" && (
          <input data-testid="repurpose-url-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/blog/agentic-ai" className="w-full rounded-xl border border-[#B7C2FF] px-4 py-3 text-sm outline-none focus:border-[#2962FF]" />
        )}
        {source === "text" && (
          <textarea data-testid="repurpose-text-input" value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Paste an article, case study, press release or long post…" className="w-full rounded-xl border border-[#B7C2FF] p-4 text-sm outline-none focus:border-[#2962FF] resize-none" />
        )}

        <div>
          <label className="text-sm font-semibold text-[#0B1657]">Output</label>
          <div className="mt-2 flex gap-2">
            {[{ id: "carousel", label: "Carousel", icon: Layers }, { id: "campaign", label: "Full Campaign", icon: Megaphone }].map((o) => {
              const Icon = o.icon; const on = output === o.id;
              return (
                <button key={o.id} data-testid={`output-${o.id}`} onClick={() => setOutput(o.id)} className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${on ? "border-[#6A48FF] bg-[#6A48FF]/6 text-[#6A48FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                  <Icon className="h-4 w-4" /> {o.label}
                </button>
              );
            })}
          </div>
        </div>

        {output === "carousel" ? (
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Platform</label>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PLATFORMS.map((p) => {
                const Icon = p.icon; const on = platform === p.id;
                return (
                  <button key={p.id} data-testid={`rp-platform-${p.id.toLowerCase()}`} onClick={() => setPlatform(p.id)} className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${on ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                    <Icon className="h-4 w-4" /> {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Platforms</label>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PLATFORMS.map((p) => {
                const Icon = p.icon; const on = platforms.includes(p.id);
                return (
                  <button key={p.id} data-testid={`rp-platforms-${p.id.toLowerCase()}`} onClick={() => togglePlatform(p.id)} className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${on ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                    <Icon className="h-4 w-4" /> {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="text-sm font-semibold text-[#0B1657]">Goal</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOALS.slice(0, 8).map((g) => (
              <button key={g} onClick={() => setGoal(g)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${goal === g ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>{g}</button>
            ))}
          </div>
        </div>

        {brands.length > 0 && (
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Brand</label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => setBrandId(null)} className={`rounded-lg border px-4 py-2 text-sm font-medium ${brandId === null ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>No Brand</button>
              {brands.map((b) => (
                <button key={b.id} onClick={() => setBrandId(b.id)} className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${brandId === b.id ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: b.primary_color }} /> {b.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <button data-testid="repurpose-submit-btn" onClick={submit} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-6 py-3.5 text-sm font-semibold">
          <Sparkles className="h-4 w-4" /> Repurpose Now <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
