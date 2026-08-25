import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Shield, Search, Loader2, Upload, Check, X, Eye } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const STATUS_LABELS = {
  metadata: { t: "Metadata", c: "#6E7492" },
  in_design: { t: "In Design", c: "#F2AE4A" },
  qa: { t: "QA", c: "#6A48FF" },
  published: { t: "Published", c: "#2962FF" },
};

export default function AdminTemplates() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const isAdmin = user?.is_admin;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get("/admin/templates", { params: { q: q || undefined, status: status || undefined, page, page_size: 20 } });
      setItems(r.data.templates); setTotal(r.data.total); setCounts(r.data.statusCounts);
    } catch (e) {
      if (e?.response?.status === 403) toast.error("Admin access required");
    } finally { setLoading(false); }
  }, [q, status, page]);

  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const setLifecycle = async (t, newStatus) => {
    setBusyId(t.templateId);
    try {
      await api.patch(`/admin/templates/${t.templateId}`, { status: newStatus });
      toast.success(`${t.templateId} → ${STATUS_LABELS[newStatus].t}`);
      load();
    } catch (e) { toast.error(e?.response?.data?.detail || "Update failed"); }
    finally { setBusyId(null); }
  };

  const runImport = async () => {
    setImporting(true);
    try {
      const r = await api.post("/admin/templates/import");
      toast.success(`Import complete · added ${r.data.added}`);
      load();
    } catch (e) { toast.error("Import failed"); }
    finally { setImporting(false); }
  };

  if (user && !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <Shield className="h-10 w-10 text-[#B7C2FF] mx-auto" />
        <h1 className="mt-4 font-display text-2xl font-bold text-[#0B1657]">Admin only</h1>
        <p className="mt-2 text-[#6E7492]">You need admin access to manage the template catalogue.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#2962FF]" />
          <h1 className="font-display text-3xl font-extrabold text-[#0B1657]">Template Manager</h1>
        </div>
        <button data-testid="admin-import-btn" onClick={runImport} disabled={importing} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
          {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Re-run Import
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {["metadata", "in_design", "qa", "published"].map((s) => (
          <button key={s} data-testid={`admin-count-${s}`} onClick={() => { setStatus(status === s ? "" : s); setPage(1); }} className={`ceq-card rounded-xl p-4 text-left transition-all ${status === s ? "ring-2 ring-[#2962FF]" : ""}`}>
            <p className="font-display text-2xl font-bold" style={{ color: STATUS_LABELS[s].c }}>{counts[s] ?? 0}</p>
            <p className="text-xs text-[#6E7492]">{STATUS_LABELS[s].t}</p>
          </button>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#B7C2FF] bg-white px-3 max-w-md">
        <Search className="h-4 w-4 text-[#6E7492]" />
        <input data-testid="admin-search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search by name or Template ID…" className="w-full py-2.5 text-sm outline-none" />
      </div>

      <div className="mt-4 ceq-card rounded-2xl overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-2 px-4 py-3 border-b border-[#B7C2FF]/40 text-[11px] font-semibold uppercase tracking-wide text-[#6E7492]">
          <div className="col-span-2">ID</div><div className="col-span-4">Name</div><div className="col-span-2">Industry</div><div className="col-span-1">Prio</div><div className="col-span-1">Status</div><div className="col-span-2 text-right">Actions</div>
        </div>
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>
        ) : items.map((t) => {
          const sl = STATUS_LABELS[t.lifecycleStatus] || STATUS_LABELS.metadata;
          return (
            <div key={t.templateId} data-testid={`admin-row-${t.templateId}`} className="grid grid-cols-2 md:grid-cols-12 gap-2 px-4 py-3 border-b border-[#B7C2FF]/25 items-center text-sm">
              <div className="md:col-span-2 font-mono text-xs text-[#6E7492]">{t.templateId}</div>
              <div className="md:col-span-4 font-medium text-[#0B1657] truncate">{t.name}</div>
              <div className="md:col-span-2 text-[#6E7492] text-xs truncate">{t.industry}</div>
              <div className="md:col-span-1 text-xs">{t.priority}</div>
              <div className="md:col-span-1"><span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: `${sl.c}18`, color: sl.c }}>{sl.t}</span></div>
              <div className="md:col-span-2 flex justify-end gap-1.5">
                {t.lifecycleStatus !== "published" ? (
                  <button data-testid={`admin-publish-${t.templateId}`} onClick={() => setLifecycle(t, "published")} disabled={busyId === t.templateId} className="inline-flex items-center gap-1 rounded-lg bg-[#2962FF] px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                    {busyId === t.templateId ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Publish
                  </button>
                ) : (
                  <button data-testid={`admin-unpublish-${t.templateId}`} onClick={() => setLifecycle(t, "in_design")} disabled={busyId === t.templateId} className="inline-flex items-center gap-1 rounded-lg border border-[#B7C2FF] px-2.5 py-1.5 text-xs font-semibold text-[#6E7492] disabled:opacity-50">
                    <X className="h-3 w-3" /> Unpublish
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-[#6E7492]">
        <span>{total} templates</span>
        <div className="flex gap-2">
          <button data-testid="admin-prev" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[#B7C2FF] px-3 py-1.5 disabled:opacity-40">Prev</button>
          <span className="px-2 py-1.5">Page {page}</span>
          <button data-testid="admin-next" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[#B7C2FF] px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
