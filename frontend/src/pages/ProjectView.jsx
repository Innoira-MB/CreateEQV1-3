import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft, Palette, Zap, Download, Copy, Loader2, Wand2, Check,
  Gauge, Hash, Sparkles, Trash2, Globe, ImageIcon, FileArchive, CalendarPlus, Lock,
  MessageSquare, CheckCircle2, Clock, Send,
} from "lucide-react";
import api from "@/lib/api";
import CarouselViewer, { SlideCard } from "@/components/CarouselViewer";
import { platformById, PLATFORMS } from "@/lib/constants";
import { useJob } from "@/lib/useJob";
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";

function DesignPanel({ design, ratio, onChange }) {
  const [meta, setMeta] = useState({ fonts: [], sizePresets: [] });
  useEffect(() => { api.get("/design/meta").then((r) => setMeta(r.data)).catch(() => {}); }, []);
  const preset = meta.sizePresets.find((s) => s.ratio === ratio);
  const inp = "rounded-lg border border-[#B7C2FF] px-2 py-1.5 text-sm outline-none focus:border-[#2962FF] bg-white";
  return (
    <div className="rounded-2xl border border-[#B7C2FF] bg-[#F7F8FF] p-4 space-y-4" data-testid="design-panel">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#6A48FF]">Global design · applies to all slides</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="text-xs text-[#6E7492]">Font family
          <select data-testid="design-font" value={design.fontFamily || "Outfit"} onChange={(e) => onChange({ fontFamily: e.target.value })} className={`mt-1 w-full ${inp}`} style={{ fontFamily: `'${design.fontFamily || "Outfit"}'` }}>
            {meta.fonts.map((f) => <option key={f} value={f} style={{ fontFamily: `'${f}'` }}>{f}</option>)}
          </select>
        </label>
        <label className="text-xs text-[#6E7492]">Headline size · {design.headlineSize || 30}px
          <input data-testid="design-headline-size" type="range" min={20} max={44} value={design.headlineSize || 30} onChange={(e) => onChange({ headlineSize: Number(e.target.value) })} className="mt-2 w-full accent-[#2962FF]" />
        </label>
        <label className="text-xs text-[#6E7492]">Body size · {design.bodySize || 15}px
          <input data-testid="design-body-size" type="range" min={11} max={22} value={design.bodySize || 15} onChange={(e) => onChange({ bodySize: Number(e.target.value) })} className="mt-2 w-full accent-[#2962FF]" />
        </label>
        <label className="text-xs text-[#6E7492]">Size / platform
          <select data-testid="design-size" value={ratio} onChange={(e) => onChange({ ratio: e.target.value })} className={`mt-1 w-full ${inp}`}>
            {meta.sizePresets.map((s) => <option key={s.id} value={s.ratio}>{s.label}</option>)}
          </select>
        </label>
      </div>
      {preset && <p className="text-[11px] text-[#2962FF]" data-testid="size-recommendation">💡 {preset.rec} · Best on {preset.platforms.join(", ")}</p>}
      <div className="grid sm:grid-cols-2 gap-4 pt-1 border-t border-[#B7C2FF]/40">
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-[#0B1657]">
            <input data-testid="design-logo-toggle" type="checkbox" checked={design.showLogo !== false} onChange={(e) => onChange({ showLogo: e.target.checked })} className="accent-[#2962FF]" /> Show logo
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input data-testid="design-logo-name" value={design.brandName || ""} onChange={(e) => onChange({ brandName: e.target.value })} placeholder="Logo text" className={inp} />
            <select data-testid="design-logo-pos" value={design.logoPlacement || "bottom-right"} onChange={(e) => onChange({ logoPlacement: e.target.value })} className={inp}>
              {["top-left", "top-right", "bottom-left", "bottom-right"].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <input data-testid="design-logo-url" value={design.logoUrl || ""} onChange={(e) => onChange({ logoUrl: e.target.value })} placeholder="Logo image URL (optional)" className={`col-span-2 ${inp}`} />
          </div>
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-[#0B1657]">
            <input data-testid="design-headshot-toggle" type="checkbox" checked={!!design.showHeadshot} onChange={(e) => onChange({ showHeadshot: e.target.checked })} className="accent-[#2962FF]" /> Show headshot
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select data-testid="design-headshot-pos" value={design.headshotPlacement || "bottom-left"} onChange={(e) => onChange({ headshotPlacement: e.target.value })} className={inp}>
              {["top-left", "bottom-left"].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <input data-testid="design-headshot-url" value={design.headshotUrl || ""} onChange={(e) => onChange({ headshotUrl: e.target.value })} placeholder="Headshot image URL" className={`col-span-2 ${inp}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ApprovalBar({ projectId, initial }) {
  const STATUSES = [
    { id: "in_review", label: "In review", icon: Clock, color: "#F59E0B" },
    { id: "approved", label: "Approved", icon: CheckCircle2, color: "#0E9F6E" },
    { id: "changes_requested", label: "Changes requested", icon: MessageSquare, color: "#EF4444" },
  ];
  const [status, setStatus] = useState(initial || "draft");
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => { api.get(`/projects/${projectId}/comments`).then((r) => setComments(r.data)).catch(() => {}); }, [projectId]);

  const setApproval = async (s) => {
    try { await api.post(`/projects/${projectId}/approval`, { status: s }); setStatus(s); toast.success(`Marked ${s.replace("_", " ")}`); }
    catch (e) { toast.error("Could not update"); }
  };
  const addComment = async () => {
    if (!text.trim()) return;
    try { const r = await api.post(`/projects/${projectId}/comments`, { text }); setComments((c) => [...c, r.data]); setText(""); }
    catch (e) { toast.error("Could not comment"); }
  };
  const cur = STATUSES.find((s) => s.id === status);

  return (
    <div className="mt-6 rounded-2xl border border-[#B7C2FF] bg-white p-4" data-testid="approval-bar">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#6A48FF]">Review status</span>
          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: (cur?.color || "#94A3B8") + "1a", color: cur?.color || "#64748B" }}>{cur?.label || "Draft"}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => {
            const Icon = s.icon;
            return <button key={s.id} data-testid={`approval-${s.id}`} onClick={() => setApproval(s.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${status === s.id ? "text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`} style={status === s.id ? { background: s.color, borderColor: s.color } : {}}><Icon className="h-3.5 w-3.5" /> {s.label}</button>;
          })}
          <button data-testid="approval-comments-toggle" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><MessageSquare className="h-3.5 w-3.5" /> {comments.length}</button>
        </div>
      </div>
      {open && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {comments.length === 0 ? <p className="text-xs text-slate-400">No comments yet.</p> : comments.map((c) => (
              <div key={c.id} className="text-sm"><span className="font-semibold text-slate-800">{c.author}</span> <span className="text-slate-600">{c.text}</span>{c.kind === "approval" && <span className="ml-1 text-[10px] uppercase text-[#6A48FF]">· {c.status?.replace("_", " ")}</span>}</div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input data-testid="approval-comment-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addComment()} placeholder="Add a comment…" className="flex-1 rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            <button data-testid="approval-comment-send" onClick={addComment} className="inline-flex items-center gap-1.5 cta-primary px-4 py-2 text-sm font-semibold"><Send className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

function VisualLockPanel({ lock, setLock, onGenerate, job, count }) {
  const busy = job.status === "queued" || job.status === "running";
  const inp = "mt-1 w-full rounded-lg border border-[#B7C2FF] px-2.5 py-1.5 text-sm outline-none focus:border-[#2962FF] bg-white";
  return (
    <div className="rounded-2xl border border-[#B7C2FF] bg-white p-4 space-y-3" data-testid="visual-lock-panel">
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 text-[#6A48FF]" />
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6A48FF]">Visual Consistency Lock</p>
      </div>
      <p className="text-xs text-[#6E7492] -mt-1">Generate images for all {count} slides that share the same subject, lighting and palette — so your carousel looks like one coherent set.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs text-[#6E7492]">Subject
          <input data-testid="lock-subject" value={lock.subject} onChange={(e) => setLock((l) => ({ ...l, subject: e.target.value }))} placeholder="e.g. a confident female founder in a modern office" className={inp} />
        </label>
        <label className="text-xs text-[#6E7492]">Lighting
          <input data-testid="lock-lighting" value={lock.lighting} onChange={(e) => setLock((l) => ({ ...l, lighting: e.target.value }))} placeholder="Soft natural daylight" className={inp} />
        </label>
        <label className="text-xs text-[#6E7492]">Palette
          <input data-testid="lock-palette" value={lock.palette} onChange={(e) => setLock((l) => ({ ...l, palette: e.target.value }))} placeholder="Navy, warm gold, soft cream" className={inp} />
        </label>
        <label className="text-xs text-[#6E7492]">Style
          <input data-testid="lock-style" value={lock.style} onChange={(e) => setLock((l) => ({ ...l, style: e.target.value }))} placeholder="Editorial photography" className={inp} />
        </label>
      </div>
      {busy && (
        <div className="h-2 rounded-full bg-[#E6EAFF] overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${job.progress}%`, background: "var(--ceq-grad-cta)" }} /></div>
      )}
      <button data-testid="generate-image-pack-btn" onClick={onGenerate} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6A48FF] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 hover:bg-[#5A38E6] transition-colors">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {job.stage || "Generating consistent images…"}</> : <><Sparkles className="h-4 w-4" /> Generate consistent images</>}
      </button>
    </div>
  );
}

function ScoreRing({ score }) {
  const s = score || 0;
  const color = s >= 80 ? "#22C55E" : s >= 60 ? "#2962FF" : "#F59E0B";
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-14 w-14">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#E2E8F0" strokeWidth="3" />
          <circle cx="18" cy="18" r="15.9" fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${s} 100`} strokeLinecap="round" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-bold text-slate-900">{s}</span>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">CreateEQ Score</p>
        <p className="text-sm font-semibold text-slate-900">{s >= 80 ? "Strong" : s >= 60 ? "Good" : "Needs work"}</p>
      </div>
    </div>
  );
}

function CopyPanel({ content }) {
  const copy = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };
  return (
    <div className="space-y-4">
      {content.caption && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Caption</p>
            <button data-testid="copy-caption-btn" onClick={() => copy(content.caption, "Caption")} className="text-slate-400 hover:text-[#2962FF]"><Copy className="h-4 w-4" /></button>
          </div>
          <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{content.caption}</p>
        </div>
      )}
      {content.hashtags?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><Hash className="h-3.5 w-3.5" /> Hashtags</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {content.hashtags.map((h, i) => (
              <span key={i} className="rounded-full bg-[#2962FF]/10 px-2.5 py-1 text-xs font-medium text-[#2962FF]">{h}</span>
            ))}
          </div>
        </div>
      )}
      {content.altText && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Alt text</p>
          <p className="mt-2 text-sm text-slate-600">{content.altText}</p>
        </div>
      )}
    </div>
  );
}

function DesignerSlide({ slide, index, platform, brandId, projectId, design = {}, ratio = "4/5", onChange }) {
  const [local, setLocal] = useState(slide);
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [instr, setInstr] = useState("");

  useEffect(() => { setLocal(slide); }, [slide]);

  const save = (patch) => {
    const updated = { ...local, ...patch };
    setLocal(updated);
    onChange(index, updated);
  };

  const regen = async () => {
    if (!instr.trim()) return toast.error("Add an instruction e.g. 'make it punchier'");
    setBusy(true);
    try {
      const res = await api.post("/slides/regenerate", { slide: local, instruction: instr, platform, brand_id: brandId });
      const updated = { ...local, ...res.data };
      setLocal(updated); onChange(index, updated); setInstr("");
      toast.success(`Slide ${index + 1} regenerated`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Regenerate failed");
    } finally { setBusy(false); }
  };

  const genImage = async () => {
    const concept = local.imagePrompt || local.visualConcept || local.headline;
    if (!concept) return toast.error("No image concept for this slide");
    setImgBusy(true);
    try {
      const res = await api.post("/images/generate", { concept, style: "Modern SaaS", enhance: true, project_id: projectId, slide_index: index });
      const updated = { ...local, imageAsset: res.data.url };
      setLocal(updated); onChange(index, updated);
      toast.success(`Image added to slide ${index + 1}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Image generation failed");
    } finally { setImgBusy(false); }
  };

  return (
    <div className="grid sm:grid-cols-2 gap-5 rounded-2xl border border-slate-200 bg-white p-5">
      <SlideCard slide={local} index={index} compact ratio={ratio} design={design} />
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Slide {index + 1} · {local.layoutType || local.purpose}</p>
        <div>
          <label className="text-xs text-slate-500">Headline</label>
          <input data-testid={`edit-headline-${index}`} value={local.headline || ""} onChange={(e) => save({ headline: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
        </div>
        <div>
          <label className="text-xs text-slate-500">Body</label>
          <textarea data-testid={`edit-body-${index}`} value={local.body || ""} onChange={(e) => save({ body: e.target.value })} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2962FF] resize-none" />
        </div>
        <div>
          <label className="text-xs text-slate-500">CTA</label>
          <input data-testid={`edit-cta-${index}`} value={local.cta || ""} onChange={(e) => save({ cta: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
        </div>
        <div className="flex gap-2">
          <input data-testid={`ask-createeq-${index}`} value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="Ask CreateEQ: make this more premium…" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#6A48FF]" />
          <button data-testid={`regen-slide-${index}`} onClick={regen} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-[#6A48FF] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />} AI
          </button>
        </div>
        <button data-testid={`gen-image-${index}`} onClick={genImage} disabled={imgBusy} className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#B7C2FF] bg-[#F7F8FF] px-3 py-2 text-xs font-semibold text-[#2962FF] disabled:opacity-50 hover:bg-[#EEF1FF] transition-colors">
          {imgBusy ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating image… (up to 60s)</> : <><ImageIcon className="h-3.5 w-3.5" /> {local.imageAsset ? "Regenerate image" : "Generate image"}</>}
        </button>
      </div>
    </div>
  );
}

export default function ProjectView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [designer, setDesigner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adaptOpen, setAdaptOpen] = useState(false);
  const [adaptTargets, setAdaptTargets] = useState([]);
  const [adapting, setAdapting] = useState(false);
  const [lock, setLock] = useState({ subject: "", lighting: "Soft natural daylight", palette: "", style: "Editorial photography" });
  const [schedOpen, setSchedOpen] = useState(false);
  const [sched, setSched] = useState({ date: new Date().toISOString().slice(0, 10), time: "09:00", status: "planned" });
  const [schedBusy, setSchedBusy] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const exportRef = useRef(null);
  const imgJob = useJob();

  useEffect(() => {
    api.get(`/projects/${id}`).then((r) => setProject(r.data)).catch(() => toast.error("Project not found")).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;
  if (!project) return <div className="text-center py-24 text-slate-500">Project not found.</div>;

  const isCampaign = project.type === "campaign";
  const content = project.content || {};
  const plat = platformById(project.platform);
  const design = content.design || {};
  const ratioOverride = design.ratio || plat.ratio;

  const updateDesign = (patch) => {
    setProject((p) => ({ ...p, content: { ...p.content, design: { ...(p.content.design || {}), ...patch } } }));
  };

  const updateSlide = (idx, updated) => {
    const slides = [...(content.slides || [])];
    slides[idx] = updated;
    setProject({ ...project, content: { ...content, slides } });
  };

  const saveProject = async () => {
    setSaving(true);
    try {
      await api.put(`/projects/${id}`, { content: project.content, title: project.title });
      toast.success("Saved");
    } catch (e) { toast.error("Save failed"); } finally { setSaving(false); }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${project.title.replace(/\s+/g, "-")}.json`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported JSON");
  };

  const exportPdf = async () => {
    const slides = content.slides || [];
    if (!slides.length) return;
    const t = toast.loading("Building PDF…");
    try {
      const { jsPDF } = await import("jspdf");
      const [rw, rh] = (design.ratio || plat.ratio || "4/5").split("/").map(Number);
      const W = 1080, H = Math.round(W * (rh / rw));
      const doc = new jsPDF({ orientation: W >= H ? "landscape" : "portrait", unit: "px", format: [W, H] });
      const hexOf = (s) => (s && s.match(/#[0-9a-fA-F]{6}/) ? s.match(/#[0-9a-fA-F]{6}/)[0] : "#0B1657");
      slides.forEach((s, i) => {
        if (i > 0) doc.addPage([W, H], W >= H ? "landscape" : "portrait");
        doc.setFillColor(hexOf(s.bg)); doc.rect(0, 0, W, H, "F");
        doc.setTextColor("#FFFFFF");
        doc.setFont("helvetica", "bold"); doc.setFontSize(46);
        doc.text(doc.splitTextToSize(s.headline || "", W - 140), 70, 200);
        if (s.body) { doc.setFont("helvetica", "normal"); doc.setFontSize(24); doc.text(doc.splitTextToSize(s.body, W - 140), 70, 340); }
        (s.bullets || []).forEach((b, bi) => { doc.setFontSize(22); doc.text("• " + b, 70, 460 + bi * 44); });
        if (s.cta) { doc.setFillColor(hexOf(s.accent || content.accent || "#2962FF")); doc.roundedRect(70, H - 130, Math.min(360, 40 + (s.cta.length * 14)), 54, 12, 12, "F"); doc.setTextColor("#FFFFFF"); doc.setFontSize(22); doc.text(s.cta, 92, H - 96); }
        if (design.showLogo !== false) { doc.setTextColor("#FFFFFF"); doc.setFontSize(18); doc.text(design.brandName || "CreateEQ", W - 200, H - 96); }
      });
      doc.save(`${project.title.replace(/\s+/g, "-")}.pdf`);
      toast.success("Exported PDF", { id: t });
    } catch (e) {
      toast.error("PDF export failed", { id: t });
    }
  };

  const exportImagePack = async () => {
    const slides = content.slides || [];
    if (!slides.length || !exportRef.current) return;
    setPackBusy(true);
    const t = toast.loading("Rendering high-res image pack…");
    try {
      const { toPng } = await import("html-to-image");
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const nodes = exportRef.current.querySelectorAll("[data-export-slide]");
      for (let i = 0; i < nodes.length; i++) {
        const dataUrl = await toPng(nodes[i], { pixelRatio: 2, cacheBust: true, skipFonts: true });
        const base64 = dataUrl.split(",")[1];
        zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${project.title.replace(/\s+/g, "-")}-image-pack.zip`; a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${nodes.length} PNG slides`, { id: t });
    } catch (e) {
      toast.error("Image pack export failed", { id: t });
    } finally { setPackBusy(false); }
  };

  const generateImages = () => {
    imgJob.start("project-images", {
      subject: lock.subject, lighting: lock.lighting, palette: lock.palette, style: lock.style,
    }, {
      onDone: async () => {
        toast.success("Consistent image pack generated");
        const r = await api.get(`/projects/${id}`);
        setProject(r.data);
      },
      onError: (e) => toast.error(e || "Image generation failed"),
    });
  };

  const saveSchedule = async () => {
    setSchedBusy(true);
    try {
      await api.post("/schedule", {
        project_id: id, title: project.title, platform: project.platform || (project.platforms || [])[0] || "LinkedIn",
        date: sched.date, time: sched.time, status: sched.status,
      });
      toast.success("Added to your content calendar");
      setSchedOpen(false);
    } catch (e) { toast.error("Could not schedule"); }
    finally { setSchedBusy(false); }
  };

  const remove = async () => {
    await api.delete(`/projects/${id}`);
    toast.success("Deleted");
    navigate("/projects");
  };

  const toggleTarget = (pid) => setAdaptTargets((t) => (t.includes(pid) ? t.filter((x) => x !== pid) : [...t, pid]));

  const runAdapt = async () => {
    if (!adaptTargets.length) return toast.error("Select at least one platform");
    setAdapting(true);
    try {
      const res = await api.post(`/projects/${id}/adapt`, { platforms: adaptTargets });
      toast.success(`Created ${res.data.created.length} adaptation${res.data.created.length !== 1 ? "s" : ""}`);
      setAdaptOpen(false); setAdaptTargets([]);
      navigate("/projects");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Adaptation failed");
    } finally { setAdapting(false); }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button data-testid="project-back-btn" onClick={() => navigate(-1)} className="h-9 w-9 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50">
            <ArrowLeft className="h-4 w-4 text-slate-600" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">{project.title}</h1>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold uppercase tracking-wide text-slate-500">{project.kind}</span>
              <span className="rounded-full bg-[#2962FF]/10 px-2.5 py-0.5 font-semibold text-[#2962FF]">{project.platform || (project.platforms || []).join(" · ")}</span>
              <span className="text-slate-400">{project.status}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isCampaign && (
            <button data-testid="toggle-designer-btn" onClick={() => setDesigner((d) => !d)} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${designer ? "bg-[#6A48FF] text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
              {designer ? <><Zap className="h-4 w-4" /> Express Mode</> : <><Palette className="h-4 w-4" /> Designer Mode</>}
            </button>
          )}
          {!isCampaign && (
            <button data-testid="adapt-everywhere-btn" onClick={() => setAdaptOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-[#B7C2FF] bg-white px-4 py-2 text-sm font-semibold text-[#2962FF] hover:bg-[#F7F8FF] transition-colors">
              <Globe className="h-4 w-4" /> Adapt Everywhere
            </button>
          )}
          {designer && (
            <button data-testid="save-project-btn" onClick={saveProject} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#0B1657] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save
            </button>
          )}
          {!isCampaign && (
            <button data-testid="export-pdf-btn" onClick={exportPdf} className="inline-flex items-center gap-2 rounded-full cta-primary px-4 py-2 text-sm font-semibold">
              <Download className="h-4 w-4" /> Export PDF
            </button>
          )}
          {!isCampaign && (
            <button data-testid="export-pack-btn" onClick={exportImagePack} disabled={packBusy} className="inline-flex items-center gap-2 rounded-full border border-[#B7C2FF] bg-white px-4 py-2 text-sm font-semibold text-[#2962FF] hover:bg-[#F7F8FF] disabled:opacity-60">
              {packBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />} Image Pack
            </button>
          )}
          <button data-testid="schedule-project-btn" onClick={() => setSchedOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <CalendarPlus className="h-4 w-4" /> Schedule
          </button>
          <button data-testid="export-btn" onClick={exportJson} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" /> Export JSON
          </button>
          <button data-testid="delete-project-btn" onClick={remove} className="h-9 w-9 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-red-50 hover:border-red-200 group">
            <Trash2 className="h-4 w-4 text-slate-400 group-hover:text-red-500" />
          </button>
        </div>
      </div>

      {isCampaign && <ApprovalBar projectId={id} initial={project.approval_status} />}

      {/* CAMPAIGN VIEW */}
      {isCampaign ? (
        <div className="mt-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><Sparkles className="h-4 w-4" /> Campaign Strategy</div>
            {content.strategy && (
              <div className="mt-4 grid md:grid-cols-2 gap-6">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Positioning</p>
                  <p className="mt-1 text-sm text-slate-600">{content.strategy.positioning}</p>
                  <p className="mt-4 text-sm font-semibold text-slate-900">Narrative</p>
                  <p className="mt-1 text-sm text-slate-600">{content.strategy.narrative}</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Key messages</p>
                  <ul className="mt-1 space-y-1">
                    {(content.strategy.keyMessages || []).map((m, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-600"><Check className="h-4 w-4 text-[#2962FF] mt-0.5 shrink-0" /> {m}</li>
                    ))}
                  </ul>
                  <p className="mt-4 text-sm text-slate-600"><span className="font-semibold text-slate-900">Audience:</span> {content.audience}</p>
                </div>
              </div>
            )}
          </div>

          {content.publishingSequence?.length > 0 && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-sm font-semibold text-slate-900">Suggested publishing sequence</p>
              <div className="mt-3 flex flex-col gap-2">
                {content.publishingSequence.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm text-slate-600"><span className="h-6 w-6 rounded-full bg-[#2962FF]/10 text-[#2962FF] text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span> {s}</div>
                ))}
              </div>
            </div>
          )}

          <h2 className="mt-8 font-display text-lg font-bold text-slate-900">Campaign assets ({(content.assets || []).length})</h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5">
            {(content.assets || []).map((a, i) => {
              const ap = platformById(a.platform);
              const AIcon = ap.icon;
              return (
                <div key={a.id || i} data-testid={`campaign-asset-card-${i}`} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"><AIcon className="h-3.5 w-3.5" /> {a.platform}</span>
                    <span className="rounded-full bg-[#4E59FF]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#4E59FF]">{a.type}</span>
                  </div>
                  <p className="mt-3 font-display font-bold text-slate-900">{a.title || a.headline}</p>
                  {a.headline && a.title !== a.headline && <p className="mt-1 text-sm font-semibold text-slate-700">{a.headline}</p>}
                  {a.body && <p className="mt-2 text-sm text-slate-600 line-clamp-3">{a.body}</p>}
                  {a.slides?.length > 0 && (
                    <div className="mt-3 -mx-1 flex gap-2 overflow-x-auto ceq-scroll pb-1">
                      {a.slides.map((s, si) => (
                        <div key={si} className="w-24 shrink-0"><SlideCard slide={s} index={si} compact ratio="4/5" /></div>
                      ))}
                    </div>
                  )}
                  {a.caption && (
                    <details className="mt-3">
                      <summary className="text-xs font-semibold text-[#2962FF] cursor-pointer">View caption</summary>
                      <p className="mt-2 text-sm text-slate-600 whitespace-pre-wrap">{a.caption}</p>
                    </details>
                  )}
                  {a.hashtags?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {a.hashtags.slice(0, 6).map((h, hi) => <span key={hi} className="text-xs text-[#2962FF]">{h}</span>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* PROJECT (carousel / post) VIEW */
        <div className="mt-8 grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            {designer ? (
              <div className="space-y-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><Palette className="h-4 w-4" /> Designer Mode — edit every slide</div>
                <DesignPanel design={design} ratio={ratioOverride} onChange={updateDesign} />
                <VisualLockPanel lock={lock} setLock={setLock} onGenerate={generateImages} job={imgJob} count={(content.slides || []).length} />
                {(content.slides || []).map((s, i) => (
                  <DesignerSlide key={s.id || i} slide={s} index={i} platform={project.platform} brandId={project.brand_id} projectId={id} design={design} ratio={ratioOverride} onChange={updateSlide} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8">
                <CarouselViewer slides={content.slides || []} ratio={ratioOverride} accent={content.accent || plat.color} design={design} />
              </div>
            )}
          </div>
          <div className="space-y-4">
            {content.createEQScore && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <ScoreRing score={content.createEQScore.overall} />
                {content.createEQScore.suggestions?.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {content.createEQScore.suggestions.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-600"><Gauge className="h-3.5 w-3.5 text-[#2962FF] mt-0.5 shrink-0" /> {s}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {content.visualDirection && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Creative direction</p>
                <p className="mt-2 text-sm text-slate-600">{content.visualDirection}</p>
              </div>
            )}
            <CopyPanel content={content} />
          </div>
        </div>
      )}

      <Dialog open={adaptOpen} onOpenChange={setAdaptOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Adapt Everywhere</DialogTitle>
            <DialogDescription>Genuinely re-craft this content for each platform you pick.</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-slate-500 -mt-2">CreateEQ genuinely re-crafts this content — hook, length, tone, CTA and hashtags — for each platform. Not just a resize.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {PLATFORMS.filter((p) => p.id !== project.platform).map((p) => {
              const Icon = p.icon; const on = adaptTargets.includes(p.id);
              return (
                <button key={p.id} data-testid={`adapt-target-${p.id.toLowerCase()}`} onClick={() => toggleTarget(p.id)} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-xs font-medium transition-colors ${on ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                  <Icon className="h-4 w-4" /> {p.label} {on && <Check className="h-3.5 w-3.5 ml-auto" />}
                </button>
              );
            })}
          </div>
          <button data-testid="run-adapt-btn" onClick={runAdapt} disabled={adapting} className="mt-5 w-full inline-flex items-center justify-center gap-2 cta-primary px-6 py-3 text-sm font-semibold disabled:opacity-60">
            {adapting ? <><Loader2 className="h-4 w-4 animate-spin" /> Adapting…</> : <><Globe className="h-4 w-4" /> Adapt to {adaptTargets.length || ""} platform{adaptTargets.length !== 1 ? "s" : ""}</>}
          </button>
        </DialogContent>
      </Dialog>

      {/* Schedule dialog */}
      <Dialog open={schedOpen} onOpenChange={setSchedOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Schedule this post</DialogTitle>
            <DialogDescription>Plan it on your content calendar. No account connection needed.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-[#6E7492]">Date
              <input data-testid="sched-date" type="date" value={sched.date} onChange={(e) => setSched((s) => ({ ...s, date: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            </label>
            <label className="text-xs text-[#6E7492]">Time
              <input data-testid="sched-time" type="time" value={sched.time} onChange={(e) => setSched((s) => ({ ...s, time: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            </label>
          </div>
          <DialogFooter className="mt-2">
            <button data-testid="sched-save" onClick={saveSchedule} disabled={schedBusy} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
              {schedBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />} Add to calendar
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden high-res render surface for Image Pack export */}
      {!isCampaign && (content.slides || []).length > 0 && (
        <div ref={exportRef} aria-hidden="true" style={{ position: "fixed", left: -99999, top: 0, pointerEvents: "none", opacity: 0 }}>
          {(content.slides || []).map((s, i) => (
            <div key={s.id || i} data-export-slide style={{ width: 1080, marginBottom: 8 }}>
              <SlideCard slide={s} index={i} ratio={ratioOverride} accent={content.accent || plat.color} design={design} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
