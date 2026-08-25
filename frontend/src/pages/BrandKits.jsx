import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Palette, Plus, Loader2, Trash2, Pencil, X, Download } from "lucide-react";
import api from "@/lib/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

const EMPTY = {
  name: "", tagline: "", primary_color: "#0B1657", accent_color: "#2962FF",
  fonts: "", tone: "Professional", cta_style: "", website: "",
  hashtags: "", banned_phrases: "", instructions: "",
};

const TONES = ["Professional", "Executive", "Conversational", "Educational", "Bold", "Luxury", "Inspirational", "Friendly", "Minimal", "Playful", "Authoritative"];

export default function BrandKits() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);

  const importFromUrl = async () => {
    if (!importUrl.trim()) return toast.error("Paste your website URL");
    setImporting(true);
    try {
      const r = await api.post("/brands/import-from-url", { url: importUrl });
      const s = r.data.suggested || {};
      setForm((f) => ({ ...f, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)) }));
      toast.success("Brand details imported — review and save");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not analyze that site");
    } finally { setImporting(false); }
  };

  const load = () => { api.get("/brands").then((r) => setBrands(r.data)).catch(() => {}).finally(() => setLoading(false)); };
  useEffect(load, []);

  const openNew = () => { setForm(EMPTY); setEditId(null); setOpen(true); };
  const openEdit = (b) => { setForm(b); setEditId(b.id); setOpen(true); };

  const save = async () => {
    if (!form.name.trim()) return toast.error("Brand name is required");
    setSaving(true);
    try {
      if (editId) await api.put(`/brands/${editId}`, form);
      else await api.post("/brands", form);
      toast.success("Brand kit saved");
      setOpen(false); load();
    } catch (e) { toast.error("Save failed"); } finally { setSaving(false); }
  };

  const remove = async (id) => {
    await api.delete(`/brands/${id}`);
    setBrands((b) => b.filter((x) => x.id !== id));
    toast.success("Deleted");
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">Brand Kits</h1>
          <p className="mt-1 text-sm text-slate-500">Store colors, tone and rules so CreateEQ stays on-brand.</p>
        </div>
        <button data-testid="new-brand-btn" onClick={openNew} className="inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D50E0]">
          <Plus className="h-4 w-4" /> New Brand
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>
      ) : brands.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-16 text-center">
          <Palette className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="mt-4 text-slate-500">No brand kits yet.</p>
          <button data-testid="empty-brand-btn" onClick={openNew} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-5 py-2.5 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Create a Brand Kit</button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {brands.map((b) => (
            <div key={b.id} data-testid={`brand-card-${b.id}`} className={`rounded-2xl border bg-white p-5 ${b.archived ? "border-amber-200 opacity-75" : "border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  <span className="h-8 w-8 rounded-lg" style={{ background: b.primary_color }} />
                  <span className="h-8 w-8 rounded-lg" style={{ background: b.accent_color }} />
                </div>
                <div className="flex gap-1">
                  <button data-testid={`edit-brand-${b.id}`} onClick={() => openEdit(b)} className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-slate-100"><Pencil className="h-4 w-4 text-slate-500" /></button>
                  <button data-testid={`delete-brand-${b.id}`} onClick={() => remove(b.id)} className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-red-50"><Trash2 className="h-4 w-4 text-slate-400 hover:text-red-500" /></button>
                </div>
              </div>
              <p className="mt-4 font-display font-bold text-slate-900">{b.name}</p>
              {b.tagline && <p className="text-sm text-slate-500">{b.tagline}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{b.tone}</span>
                {b.archived && <span data-testid={`brand-archived-${b.id}`} className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Archived — Upgrade to reactivate</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto ceq-scroll">
          <DialogHeader><DialogTitle>{editId ? "Edit" : "New"} Brand Kit</DialogTitle>
            <DialogDescription>Store colors, tone and rules so CreateEQ stays on-brand.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-[#B7C2FF] bg-[#F7F8FF] p-3">
              <label className="text-xs font-semibold text-[#0B1657]">Import brand from website</label>
              <div className="mt-1.5 flex gap-2">
                <input data-testid="brand-import-url" value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder="yourbrand.com" className="input flex-1" />
                <button data-testid="brand-import-btn" onClick={importFromUrl} disabled={importing} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1657] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 shrink-0">
                  {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Import
                </button>
              </div>
              <p className="mt-1 text-[10px] text-[#6E7492]">We'll suggest colors, logo and details for you to review.</p>
            </div>
            <Field label="Brand name" testid="brand-name-input"><input value={form.name} onChange={set("name")} className="input" /></Field>
            <Field label="Tagline"><input value={form.tagline} onChange={set("tagline")} className="input" placeholder="One Idea. Every Platform." /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Primary color"><div className="flex gap-2 items-center"><input type="color" value={form.primary_color} onChange={set("primary_color")} className="h-10 w-12 rounded-lg border border-slate-200" /><input value={form.primary_color} onChange={set("primary_color")} className="input" /></div></Field>
              <Field label="Accent color"><div className="flex gap-2 items-center"><input type="color" value={form.accent_color} onChange={set("accent_color")} className="h-10 w-12 rounded-lg border border-slate-200" /><input value={form.accent_color} onChange={set("accent_color")} className="input" /></div></Field>
            </div>
            <Field label="Tone of voice">
              <select value={form.tone} onChange={set("tone")} className="input">{TONES.map((t) => <option key={t}>{t}</option>)}</select>
            </Field>
            <Field label="Website"><input value={form.website} onChange={set("website")} className="input" placeholder="https://…" /></Field>
            <Field label="Preferred hashtags"><input value={form.hashtags} onChange={set("hashtags")} className="input" placeholder="#AgenticAI #Innoira" /></Field>
            <Field label="Banned phrases"><input value={form.banned_phrases} onChange={set("banned_phrases")} className="input" placeholder="revolutionary, game-changer" /></Field>
            <Field label="Brand instructions"><textarea value={form.instructions} onChange={set("instructions")} rows={3} className="input resize-none" placeholder="Always lead with customer outcomes. Never use exclamation marks." /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <button data-testid="brand-cancel-btn" onClick={() => setOpen(false)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
              <button data-testid="brand-save-btn" onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <style>{`.input{width:100%;border:1px solid #E2E8F0;border-radius:0.6rem;padding:0.55rem 0.75rem;font-size:0.875rem;outline:none}.input:focus{border-color:#2962FF}`}</style>
    </div>
  );
}

function Field({ label, children, testid }) {
  return (
    <label className="block" data-testid={testid}>
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
