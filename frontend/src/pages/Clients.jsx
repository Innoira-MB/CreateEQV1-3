import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Users, Plus, Loader2, ArrowRight, Sparkles, Building2, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { PLATFORMS } from "@/lib/constants";
import { useJob } from "@/lib/useJob";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function Clients() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [form, setForm] = useState({ name: "", industry: "", notes: "" });
  const [gen, setGen] = useState({ client_id: "", objective: "Awareness", product: "", audience: "", channels: ["LinkedIn", "Instagram"], tone: "Professional", duration: "2 weeks" });
  const job = useJob();

  const load = async () => {
    try { const r = await api.get("/clients"); setClients(r.data); }
    catch (e) { if (e?.response?.status === 402) setLocked(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim()) return toast.error("Add a client name");
    try { await api.post("/clients", form); toast.success("Client added"); setNewOpen(false); setForm({ name: "", industry: "", notes: "" }); load(); }
    catch (e) { toast.error(e?.response?.data?.detail?.message || "Could not add"); }
  };
  const openGen = (c) => { setGen((g) => ({ ...g, client_id: c.id })); setGenOpen(true); };
  const runGen = () => {
    if (!gen.product.trim()) return toast.error("What are you promoting?");
    setGenOpen(false);
    api.post(`/clients/${gen.client_id}/generate-campaign`, gen).then((r) => {
      job.attach(r.data.job_id, { onDone: (res) => { toast.success("Client campaign ready!"); navigate(`/projects/${res.project_id}`); }, onError: (e) => toast.error(e || "Failed") });
    }).catch(() => toast.error("Failed to start"));
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;

  if (locked) return (
    <div className="max-w-2xl mx-auto px-6 py-16 text-center">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1657]"><Users className="h-7 w-7 text-[#2962FF]" /></div>
      <h1 className="mt-5 font-display text-3xl font-extrabold text-[#0B1657]">Client Campaign Generator</h1>
      <p className="mt-3 text-slate-600">Manage multiple client brands, generate complete campaigns per client, and run review & approval — on CreateEQ Scale.</p>
      <button data-testid="clients-upgrade" onClick={() => navigate("/pricing")} className="mt-6 inline-flex items-center gap-2 cta-primary px-7 py-3.5 text-sm font-semibold">Upgrade to Scale <ArrowRight className="h-4 w-4" /></button>
    </div>
  );

  if (job.status === "queued" || job.status === "running") return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div className="w-full max-w-sm">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "var(--ceq-grad-cta)" }}><Sparkles className="h-7 w-7 text-white" /></div>
        <h2 className="mt-6 font-display text-2xl font-bold text-[#0B1657]">Building the client campaign</h2>
        <p className="mt-1 text-sm text-[#6E7492]">{job.stage}</p>
        <div className="mt-5 h-2 rounded-full bg-[#E6EAFF] overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${job.progress}%`, background: "var(--ceq-grad-cta)" }} /></div>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><Users className="h-4 w-4" /> Client Studio</div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#0B1657]">Client workspaces</h1>
          <p className="mt-1 text-[#6E7492]">Run your content engine across every client brand.</p>
        </div>
        <button data-testid="client-new-btn" onClick={() => setNewOpen(true)} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold"><Plus className="h-4 w-4" /> New client</button>
      </div>

      {clients.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#B7C2FF] bg-white p-16 text-center">
          <Building2 className="h-10 w-10 text-[#B7C2FF] mx-auto" />
          <p className="mt-4 text-[#6E7492]">No clients yet. Add your first client to generate campaigns.</p>
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {clients.map((c) => (
            <div key={c.id} data-testid={`client-card-${c.id}`} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-bold" style={{ background: c.primary_color || "#0B1657" }}>{c.name?.[0] || "C"}</span>
                <button onClick={async () => { await api.delete(`/clients/${c.id}`); load(); }} className="text-slate-300 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
              <p className="mt-3 font-display font-bold text-[#0B1657]">{c.name}</p>
              <p className="text-xs text-[#6E7492]">{c.industry || "—"}</p>
              <button data-testid={`client-generate-${c.id}`} onClick={() => openGen(c)} className="mt-4 w-full inline-flex items-center justify-center gap-2 cta-primary px-4 py-2.5 text-sm font-semibold">Generate campaign <ArrowRight className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New client workspace</DialogTitle><DialogDescription>Store a client brand to generate campaigns for.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <input data-testid="client-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Client name" className="w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            <input data-testid="client-industry" value={form.industry} onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))} placeholder="Industry (e.g. Real Estate)" className="w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            <button data-testid="client-create" onClick={create} className="w-full cta-primary px-5 py-2.5 text-sm font-semibold">Add client</button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Generate client campaign</DialogTitle><DialogDescription>CreateEQ builds a complete campaign for this client.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <input data-testid="gen-product" value={gen.product} onChange={(e) => setGen((g) => ({ ...g, product: e.target.value }))} placeholder="Product / service to promote" className="w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            <input data-testid="gen-audience" value={gen.audience} onChange={(e) => setGen((g) => ({ ...g, audience: e.target.value }))} placeholder="Target audience" className="w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.slice(0, 5).map((p) => { const on = gen.channels.includes(p.id); return (
                <button key={p.id} onClick={() => setGen((g) => ({ ...g, channels: on ? g.channels.filter((x) => x !== p.id) : [...g.channels, p.id] }))} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>{p.label}</button>
              ); })}
            </div>
            <button data-testid="gen-run" onClick={runGen} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold"><Sparkles className="h-4 w-4" /> Generate campaign</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
