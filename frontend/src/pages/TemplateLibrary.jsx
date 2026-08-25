import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Search, Sparkles, Heart, Eye, Wand2, Palette, Layers, Loader2, ChevronRight,
  Filter, X, Check, ArrowRight,
} from "lucide-react";
import api from "@/lib/api";
import { SlideCard } from "@/components/CarouselViewer";
import CarouselViewer from "@/components/CarouselViewer";
import { platformById } from "@/lib/constants";
import { useJob } from "@/lib/useJob";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

function BrandPickDialog({ open, onOpenChange, brands, onConfirm, title, cta, busy }) {
  const [sel, setSel] = useState(null);
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>{title}</DialogTitle>
          <DialogDescription>Pick the brand kit to apply.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 mt-1">
          {brands.length === 0 && (
            <div className="text-sm text-[#6E7492]">No brand kits yet.
              <button onClick={() => navigate("/brand-kits")} className="ml-1 font-semibold text-[#2962FF] hover:underline">Create one</button>
            </div>
          )}
          {brands.map((b) => (
            <button key={b.id} data-testid={`brandpick-${b.id}`} onClick={() => setSel(b.id)} className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${sel === b.id ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
              <span className="flex items-center gap-2"><span className="h-4 w-4 rounded-full" style={{ background: b.primary_color }} /> {b.name}</span>
              {sel === b.id && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
        <button data-testid="brandpick-confirm" disabled={!sel || busy} onClick={() => onConfirm(sel)} className="mt-4 w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-3 text-sm font-semibold disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Palette className="h-4 w-4" />} {cta}
        </button>
      </DialogContent>
    </Dialog>
  );
}

function TemplateCard({ t, brands, onFav, onUse, onApplyBrand, onSimilar, onPreview }) {
  const preview = t.preview?.[0] || { headline: t.name, body: t.useCase, purpose: t.industry };
  const BACKEND = process.env.REACT_APP_BACKEND_URL;
  const cover = t.coverImageUrl ? (t.coverImageUrl.startsWith("/api") ? `${BACKEND}${t.coverImageUrl}` : t.coverImageUrl) : null;
  return (
    <motion.div
      data-testid={`tpl-card-${t.templateId}`}
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
      className="ceq-card rounded-2xl overflow-hidden group flex flex-col"
    >
      <div className="relative p-3 pb-0">
        <div className="relative cursor-pointer" onClick={() => onPreview(t)}>
          {cover ? (
            <div className="relative w-full overflow-hidden rounded-2xl" style={{ aspectRatio: "4 / 5" }}>
              <img src={cover} alt={t.name} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(11,22,87,0.05) 0%, rgba(11,22,87,0.55) 100%)" }} />
              <div className="absolute bottom-3 left-3 right-3">
                <p className="text-white font-extrabold leading-tight text-lg line-clamp-3 drop-shadow">{preview.headline}</p>
              </div>
              <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#6A48FF]">AI Cover</span>
            </div>
          ) : (
            <div className="max-w-full">
              <SlideCard index={0} compact ratio="4/5" accent="#2962FF" slide={preview} />
            </div>
          )}
          <div className="absolute inset-3 rounded-2xl bg-[#0B1657]/0 group-hover:bg-[#0B1657]/25 transition-colors flex items-center justify-center">
            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#0B1657]"><Eye className="h-3.5 w-3.5" /> Preview</span>
          </div>
        </div>
        <button data-testid={`tpl-fav-${t.templateId}`} onClick={() => onFav(t)} className={`absolute top-5 right-5 h-8 w-8 rounded-full flex items-center justify-center backdrop-blur ${t.favorited ? "bg-[#F2AE4A] text-white" : "bg-white/90 text-[#6E7492] hover:text-[#2962FF]"}`}>
          <Heart className="h-4 w-4" fill={t.favorited ? "currentColor" : "none"} />
        </button>
        {t.isPremium && <span className="absolute top-5 left-5 rounded-full bg-[#0B1657] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#F2AE4A]">Premium</span>}
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <p className="font-display font-bold text-[#0B1657] text-sm leading-snug line-clamp-2">{t.name}</p>
        <p className="mt-1 text-xs text-[#6E7492]">{t.industry} · {t.subindustry}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#2962FF]/8 px-2 py-0.5 text-[10px] font-semibold text-[#2962FF]">{t.campaignGoal}</span>
          <span className="rounded-full bg-[#6A48FF]/8 px-2 py-0.5 text-[10px] font-semibold text-[#6A48FF]">{t.format}</span>
          <span className="text-[10px] text-[#6E7492]">{t.slides} slides</span>
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          {(t.platforms || []).slice(0, 4).map((p) => {
            const Icon = platformById(p).icon;
            return <Icon key={p} className="h-3.5 w-3.5 text-[#6E7492]" />;
          })}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button data-testid={`tpl-use-${t.templateId}`} onClick={() => onUse(t)} className="inline-flex items-center justify-center gap-1.5 cta-primary px-3 py-2 text-xs font-semibold">
            Use <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button data-testid={`tpl-brand-${t.templateId}`} onClick={() => onApplyBrand(t)} className="inline-flex items-center justify-center gap-1.5 cta-secondary px-3 py-2 text-xs font-semibold">
            <Palette className="h-3.5 w-3.5" /> Brand
          </button>
        </div>
        <button data-testid={`tpl-similar-${t.templateId}`} onClick={() => onSimilar(t)} className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[#B7C2FF] px-3 py-2 text-xs font-semibold text-[#6A48FF] hover:bg-[#F7F8FF] transition-colors">
          <Wand2 className="h-3.5 w-3.5" /> Generate Similar
        </button>
      </div>
    </motion.div>
  );
}

export default function TemplateLibrary() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ industries: [], goals: [], formats: [], styles: [] });
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState([]);
  const [q, setQ] = useState(params.get("q") || "");
  const [industry, setIndustry] = useState(params.get("industry") || "all");
  const [goal, setGoal] = useState("all");
  const [format, setFormat] = useState("all");
  const [sort, setSort] = useState("recommended");
  const [saved, setSaved] = useState(false);
  const [detail, setDetail] = useState(null);
  const [brandDialog, setBrandDialog] = useState({ open: false, template: null, mode: "brand" });
  const [actionBusy, setActionBusy] = useState(false);
  const job = useJob();

  const runSimilar = (templateId, brandId) => {
    setBrandDialog({ open: false, template: null, mode: "similar" });
    job.start("generate-similar", { template_id: templateId, brand_id: brandId || null }, {
      onDone: (res) => { toast.success(`Created ${res.created.length} variants`); navigate("/projects"); },
      onError: (e) => toast.error(e || "Failed"),
    });
  };

  useEffect(() => {
    api.get("/templates/meta/filters").then((r) => setFilters(r.data)).catch(() => {});
    api.get("/brands").then((r) => setBrands(r.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const p = { page_size: 24, sort };
    if (q) p.q = q;
    if (industry !== "all") p.industry = industry;
    if (goal !== "all") p.goal = goal;
    if (format !== "all") p.format = format;
    if (saved) p.saved = true;
    try {
      const r = await api.get("/templates", { params: p });
      setItems(r.data.templates); setTotal(r.data.total);
    } catch (e) { toast.error("Could not load templates"); }
    finally { setLoading(false); }
  }, [q, industry, goal, format, sort, saved]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const toggleFav = async (t) => {
    try {
      if (t.favorited) await api.delete(`/templates/${t.id}/favorite`);
      else await api.post(`/templates/${t.id}/favorite`);
      setItems((arr) => arr.map((x) => (x.id === t.id ? { ...x, favorited: !x.favorited } : x)));
    } catch (e) { toast.error("Could not update favorite"); }
  };

  const handleUseTemplate = async (t) => {
    const id = toast.loading("Creating your editable copy…");
    try {
      const r = await api.post(`/templates/${t.id}/use`, {});
      toast.success("Template ready to edit", { id });
      navigate(`/projects/${r.data.id}`);
    } catch (e) { toast.error(e?.response?.data?.detail || "Failed", { id }); }
  };

  const openBrand = (t) => setBrandDialog({ open: true, template: t, mode: "brand" });
  const openSimilar = (t) => setBrandDialog({ open: true, template: t, mode: "similar" });

  const confirmBrand = async (brandId) => {
    const t = brandDialog.template;
    if (brandDialog.mode === "similar") { runSimilar(t.id, brandId); return; }
    setActionBusy(true);
    try {
      const r = await api.post(`/templates/${t.id}/apply-brand`, { brand_id: brandId });
      toast.success("Brand applied");
      setBrandDialog({ open: false, template: null, mode: "brand" });
      navigate(`/projects/${r.data.id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    } finally { setActionBusy(false); }
  };

  const runSimilarNoBrand = (t) => runSimilar(t.id, null);

  const similarBusy = job.status === "queued" || job.status === "running";
  const similarFailed = job.status === "failed";

  if (similarBusy || similarFailed) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6 text-center">
        <div className="w-full max-w-sm">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "var(--ceq-grad-cta)" }}>
            <Wand2 className="h-7 w-7 text-white animate-pulse" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold text-[#0B1657]">{similarFailed ? "Generation failed" : "Generating 4 distinct variants"}</h2>
          <p className="mt-2 text-sm text-[#6E7492]">{similarFailed ? job.error : (job.stage || "Minimal · Premium · Bold · Editorial")}</p>
          {!similarFailed && <div className="mt-5 h-2 rounded-full bg-[#E6EAFF] overflow-hidden"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${job.progress}%`, background: "var(--ceq-grad-cta)" }} /></div>}
          {similarFailed && <button data-testid="similar-retry" onClick={() => job.retry({ onDone: () => navigate("/projects"), onError: (e) => toast.error(e) })} className="mt-6 inline-flex items-center gap-2 cta-primary px-6 py-3 text-sm font-semibold">Retry</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1657]">Templates</h1>
          <p className="mt-1 text-[#6E7492]">Start with a proven design or create one for your industry.</p>
        </div>
        <button data-testid="create-with-ai-btn" onClick={() => navigate("/templates/generate")} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold">
          <Sparkles className="h-4 w-4" /> Create with AI
        </button>
      </div>

      {/* Search + filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-[#B7C2FF] bg-white px-3 flex-1 min-w-[240px]">
          <Search className="h-4 w-4 text-[#6E7492]" />
          <input data-testid="tpl-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to create?" className="w-full py-2.5 text-sm outline-none bg-transparent" />
        </div>
        <FilterSelect testid="filter-industry" value={industry} onChange={setIndustry} placeholder="Industry" options={filters.industries} />
        <FilterSelect testid="filter-goal" value={goal} onChange={setGoal} placeholder="Goal" options={filters.goals} />
        <FilterSelect testid="filter-format" value={format} onChange={setFormat} placeholder="Format" options={filters.formats} />
        <button data-testid="filter-saved" onClick={() => setSaved((s) => !s)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${saved ? "border-[#F2AE4A] bg-[#F2AE4A]/10 text-[#B77C1E]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
          <Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} /> Saved
        </button>
        <FilterSelect testid="filter-sort" value={sort} onChange={setSort} placeholder="Sort" options={["recommended", "popular", "new"]} noAll />
      </div>

      <p className="mt-4 text-xs text-[#6E7492]">{loading ? "Loading…" : `${total} published templates`}</p>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#B7C2FF] bg-white p-16 text-center">
          <Layers className="h-10 w-10 text-[#B7C2FF] mx-auto" />
          <p className="mt-4 text-[#6E7492]">No templates match your filters.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {items.map((t) => (
            <TemplateCard key={t.id} t={t} brands={brands} onFav={toggleFav} onUse={handleUseTemplate} onApplyBrand={openBrand} onSimilar={openSimilar} onPreview={(tpl) => navigate(`/templates/${tpl.slug}`)} />
          ))}
        </div>
      )}

      {/* Detail modal */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto ceq-scroll">
          {detail && (
            <>
              <DialogHeader><DialogTitle>{detail.name}</DialogTitle>
                <DialogDescription>{detail.industry} · {detail.subindustry} — {detail.useCase}</DialogDescription>
              </DialogHeader>
              <div className="grid sm:grid-cols-2 gap-6 mt-2">
                <div className="ceq-card rounded-2xl p-6">
                  <CarouselViewer slides={detail.preview || []} ratio="4/5" accent="#2962FF" />
                </div>
                <div className="space-y-3 text-sm">
                  <Meta label="Campaign goal" value={detail.campaignGoal} />
                  <Meta label="Funnel stage" value={detail.funnelStage} />
                  <Meta label="Format" value={`${detail.format} · ${detail.slides} slides`} />
                  <Meta label="Platforms" value={(detail.platforms || []).join(", ")} />
                  <Meta label="Style" value={detail.style} />
                  <Meta label="Recommended CTA" value={detail.defaultCTA} />
                  <Meta label="Variations" value={(detail.variationModes || []).join(" · ")} />
                  <div className="pt-2 space-y-2">
                    <button data-testid="detail-use" onClick={() => { setDetail(null); handleUseTemplate(detail); }} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-3 text-sm font-semibold">Use Template <ArrowRight className="h-4 w-4" /></button>
                    <div className="grid grid-cols-2 gap-2">
                      <button data-testid="detail-brand" onClick={() => { const d = detail; setDetail(null); openBrand(d); }} className="cta-secondary px-4 py-2.5 text-sm font-semibold">Apply My Brand</button>
                      <button data-testid="detail-similar" onClick={() => { const d = detail; setDetail(null); openSimilar(d); }} className="rounded-[14px] border border-[#B7C2FF] px-4 py-2.5 text-sm font-semibold text-[#6A48FF] hover:bg-[#F7F8FF]">Generate Similar</button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Brand / similar dialog */}
      {brandDialog.mode === "similar" ? (
        <Dialog open={brandDialog.open} onOpenChange={(o) => !o && setBrandDialog({ open: false, template: null, mode: "similar" })}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle>Generate Similar</DialogTitle>
              <DialogDescription>Create 4 materially distinct variants (Minimal, Premium, Bold, Editorial).</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 mt-1">
              <button data-testid="similar-nobrand" onClick={() => runSimilarNoBrand(brandDialog.template)} className="w-full cta-primary px-5 py-3 text-sm font-semibold">Generate without brand</button>
              {brands.map((b) => (
                <button key={b.id} data-testid={`similar-brand-${b.id}`} onClick={() => confirmBrand(b.id)} className="w-full flex items-center gap-2 rounded-xl border border-[#B7C2FF] px-4 py-3 text-sm font-medium text-[#6E7492] hover:border-[#2962FF]">
                  <span className="h-4 w-4 rounded-full" style={{ background: b.primary_color }} /> Use {b.name}
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      ) : (
        <BrandPickDialog open={brandDialog.open} onOpenChange={(o) => !o && setBrandDialog({ open: false, template: null, mode: "brand" })} brands={brands} onConfirm={confirmBrand} title="Apply My Brand" cta="Apply & open" busy={actionBusy} />
      )}
    </div>
  );
}

function FilterSelect({ value, onChange, placeholder, options, testid, noAll }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger data-testid={testid} className="w-[150px] rounded-xl border-[#B7C2FF]"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {!noAll && <SelectItem value="all">All {placeholder}</SelectItem>}
        {options.map((o) => <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function Meta({ label, value }) {
  if (!value) return null;
  return <div><span className="text-xs font-semibold uppercase tracking-wide text-[#6E7492]">{label}</span><p className="text-[#0B1657]">{value}</p></div>;
}
