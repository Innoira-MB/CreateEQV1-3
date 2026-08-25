import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Loader2, ArrowRight, Palette, Wand2, Heart, Megaphone } from "lucide-react";
import api from "@/lib/api";
import CarouselViewer from "@/components/CarouselViewer";
import { platformById } from "@/lib/constants";
import { useJob } from "@/lib/useJob";

function Meta({ label, value }) {
  if (!value) return null;
  return <div><span className="text-xs font-semibold uppercase tracking-wide text-[#6E7492]">{label}</span><p className="text-[#0B1657]">{value}</p></div>;
}

export default function TemplateDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [t, setT] = useState(null);
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState([]);
  const [busy, setBusy] = useState(false);
  const [brandId, setBrandId] = useState(null);
  const [cover, setCover] = useState(null);
  const job = useJob();
  const coverJob = useJob();
  const BACKEND = process.env.REACT_APP_BACKEND_URL;
  const resolveCover = (u) => (u ? (u.startsWith("/api") ? `${BACKEND}${u}` : u) : null);

  useEffect(() => {
    api.get(`/templates/${slug}`).then((r) => {
      setT(r.data);
      setCover(resolveCover(r.data.coverImageUrl));
      document.title = `${r.data.name} — ${r.data.industry} Template | CreateEQ`;
      let m = document.querySelector('meta[name="description"]');
      if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
      m.content = `${r.data.useCase}. ${r.data.industry} ${r.data.format} template for ${r.data.campaignGoal}. Edit and publish with CreateEQ.`;
      // On-demand cover art the first time this template is opened
      if (!r.data.coverImageUrl) {
        api.post(`/templates/${r.data.id}/cover`, {}).then((res) => {
          if (res.data.url) { setCover(resolveCover(res.data.url)); return; }
          if (res.data.job_id) coverJob.attach(res.data.job_id, { onDone: (out) => setCover(resolveCover(out.url)) });
        }).catch(() => {});
      }
    }).catch(() => toast.error("Template not found")).finally(() => setLoading(false));
    api.get("/brands").then((r) => setBrands(r.data)).catch(() => {});
    return () => { document.title = "CreateEQ"; };
  }, [slug]);

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;
  if (!t) return <div className="text-center py-24 text-[#6E7492]">Template not found.</div>;

  const use = async () => {
    setBusy(true);
    try { const r = await api.post(`/templates/${t.id}/use`, {}); toast.success("Ready to edit"); navigate(`/projects/${r.data.id}`); }
    catch (e) { toast.error("Failed"); setBusy(false); }
  };
  const applyBrand = async () => {
    if (!brands.length) { toast.error("Create a Brand Kit first"); return navigate("/brand-kits"); }
    if (!brandId) return toast.error("Choose a brand kit");
    setBusy(true);
    try { const r = await api.post(`/templates/${t.id}/apply-brand`, { brand_id: brandId }); toast.success("Brand applied"); navigate(`/projects/${r.data.id}`); }
    catch (e) { toast.error("Failed"); setBusy(false); }
  };
  const similar = () => {
    job.start("generate-similar", { template_id: t.id, brand_id: brandId }, {
      onDone: () => { toast.success("Variants created"); navigate("/projects"); },
      onError: (e) => toast.error(e || "Failed"),
    });
  };
  const expandCampaign = async () => {
    try {
      const r = await api.post(`/templates/${t.id}/expand-campaign`, { brand_id: brandId });
      job.attach(r.data.job_id, {
        onDone: (res) => { toast.success("Campaign ready!"); navigate(`/projects/${res.project_id}`); },
        onError: (e) => toast.error(e || "Failed"),
      });
    } catch (e) { toast.error("Failed to start"); }
  };

  if (job.status === "queued" || job.status === "running") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6 text-center">
        <div className="w-full max-w-sm">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "var(--ceq-grad-cta)" }}><Wand2 className="h-7 w-7 text-white" /></div>
          <h2 className="mt-6 font-display text-2xl font-bold text-[#0B1657]">Your AI creative team is working</h2>
          <p className="mt-1 text-sm text-[#6E7492]">{job.stage || "This runs in the background."}</p>
          <div className="mt-5 h-2 rounded-full bg-[#E6EAFF] overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${job.progress}%`, background: "var(--ceq-grad-cta)" }} /></div>
        </div>
      </div>
    );
  }

  const plat = platformById(t.platforms?.[0]);
  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <button data-testid="detail-back" onClick={() => navigate("/templates")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#6E7492] hover:text-[#0B1657]"><ArrowLeft className="h-4 w-4" /> All templates</button>
      <div className="mt-4 grid md:grid-cols-2 gap-8">
        <div className="ceq-card rounded-2xl p-6">
          {cover ? (
            <div className="relative w-full overflow-hidden rounded-2xl mb-4" style={{ aspectRatio: "4 / 5" }} data-testid="detail-cover-art">
              <img src={cover} alt={t.name} className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#6A48FF]">AI Cover Art</span>
            </div>
          ) : (coverJob.status === "queued" || coverJob.status === "running") ? (
            <div className="mb-4 flex items-center justify-center rounded-2xl border border-dashed border-[#B7C2FF] bg-[#F7F8FF] text-[#6E7492] text-sm" style={{ aspectRatio: "4 / 5" }} data-testid="detail-cover-loading">
              <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Creating cover art…</span>
            </div>
          ) : null}
          <CarouselViewer slides={t.pages || []} ratio="4/5" accent={t.accent || plat.color} />
        </div>
        <div>
          <span className="inline-block rounded-full px-3 py-1 text-xs font-semibold" style={{ background: `${t.accent || "#2962FF"}18`, color: t.accent || "#2962FF" }}>{t.industry} · {t.subindustry}</span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0B1657]">{t.name}</h1>
          <p className="mt-2 text-[#6E7492]">{t.useCase}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <Meta label="Goal" value={t.campaignGoal} />
            <Meta label="Funnel" value={t.funnelStage} />
            <Meta label="Format" value={`${t.format} · ${t.slides} slides`} />
            <Meta label="Platforms" value={(t.platforms || []).join(", ")} />
            <Meta label="Style" value={t.style} />
            <Meta label="Recommended CTA" value={t.defaultCTA} />
          </div>
          <div className="mt-6 space-y-2">
            {brands.length > 0 && (
              <div className="flex flex-wrap gap-2 pb-1" data-testid="detail-brand-picker">
                <button onClick={() => setBrandId(null)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${brandId === null ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>No brand</button>
                {brands.map((b) => (
                  <button key={b.id} data-testid={`detail-brand-${b.id}`} onClick={() => setBrandId(b.id)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${brandId === b.id ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>
                    <span className="h-3 w-3 rounded-full" style={{ background: b.primary_color }} /> {b.name}
                  </button>
                ))}
              </div>
            )}
            <button data-testid="detail-page-use" disabled={busy} onClick={use} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-3 text-sm font-semibold disabled:opacity-60">Use Template <ArrowRight className="h-4 w-4" /></button>
            <button data-testid="detail-page-campaign" onClick={expandCampaign} className="w-full inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#0B1657] px-5 py-3 text-sm font-semibold text-white hover:bg-[#16245C]"><Megaphone className="h-4 w-4" /> Expand into full Campaign</button>
            <div className="grid grid-cols-2 gap-2">
              <button data-testid="detail-page-brand" disabled={busy} onClick={applyBrand} className="cta-secondary px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2"><Palette className="h-4 w-4" /> Apply Brand</button>
              <button data-testid="detail-page-similar" onClick={similar} className="rounded-[14px] border border-[#B7C2FF] px-4 py-2.5 text-sm font-semibold text-[#6A48FF] hover:bg-[#F7F8FF] inline-flex items-center justify-center gap-2"><Wand2 className="h-4 w-4" /> Generate Similar</button>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-[#6E7492]">Provenance: {t.licenseSource}</p>
        </div>
      </div>
    </div>
  );
}
