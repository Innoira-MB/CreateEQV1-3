import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FolderKanban, Search, Grid3x3, List, Plus, Loader2, Trash2 } from "lucide-react";
import api from "@/lib/api";

export default function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [view, setView] = useState("grid");
  const [filter, setFilter] = useState("all");

  const load = () => {
    api.get("/projects").then((r) => setProjects(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const remove = async (e, id) => {
    e.stopPropagation();
    await api.delete(`/projects/${id}`);
    setProjects((p) => p.filter((x) => x.id !== id));
    toast.success("Deleted");
  };

  const filtered = projects.filter((p) => {
    if (filter !== "all" && (filter === "campaigns" ? p.type !== "campaign" : p.kind !== filter)) return false;
    return p.title?.toLowerCase().includes(q.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">All your carousels, posts and campaigns.</p>
        </div>
        <button data-testid="new-project-btn" onClick={() => navigate("/create")} className="inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D50E0]">
          <Plus className="h-4 w-4" /> New
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400" />
          <input data-testid="projects-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects…" className="w-full py-2.5 text-sm outline-none" />
        </div>
        <div className="flex gap-1">
          {["all", "carousel", "post", "campaigns"].map((f) => (
            <button key={f} data-testid={`filter-${f}`} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition-colors ${filter === f ? "bg-[#0B1657] text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{f}</button>
          ))}
        </div>
        <div className="flex gap-1">
          <button data-testid="view-grid" onClick={() => setView("grid")} className={`h-9 w-9 rounded-lg flex items-center justify-center ${view === "grid" ? "bg-[#0B1657] text-white" : "bg-white border border-slate-200 text-slate-500"}`}><Grid3x3 className="h-4 w-4" /></button>
          <button data-testid="view-list" onClick={() => setView("list")} className={`h-9 w-9 rounded-lg flex items-center justify-center ${view === "list" ? "bg-[#0B1657] text-white" : "bg-white border border-slate-200 text-slate-500"}`}><List className="h-4 w-4" /></button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-16 text-center">
          <FolderKanban className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="mt-4 text-slate-500">No projects found.</p>
          <button data-testid="empty-create-btn" onClick={() => navigate("/create")} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2962FF] px-5 py-2.5 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Create your first
          </button>
        </div>
      ) : (
        <div className={view === "grid" ? "mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "mt-6 space-y-2"}>
          {filtered.map((p) => (
            <button key={p.id} data-testid={`project-card-${p.id}`} onClick={() => navigate(`/projects/${p.id}`)} className={`group text-left rounded-2xl border border-slate-200 bg-white hover:shadow-md transition-all ${view === "grid" ? "p-5" : "p-4 flex items-center justify-between"}`}>
              <div className={view === "list" ? "flex items-center gap-3" : ""}>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{p.type === "campaign" ? "campaign" : p.kind}</span>
                  <span className="rounded-full bg-[#2962FF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2962FF]">{p.platform || (p.platforms || []).join(", ")}</span>
                </div>
                <p className={`font-semibold text-sm text-slate-900 ${view === "grid" ? "mt-3 line-clamp-2" : "mt-1"}`}>{p.title}</p>
                <p className="mt-1 text-xs text-slate-400">{p.status} · {new Date(p.created_at).toLocaleDateString()}</p>
              </div>
              <span onClick={(e) => remove(e, p.id)} className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 rounded-full flex items-center justify-center hover:bg-red-50 shrink-0" data-testid={`delete-${p.id}`}>
                <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-500" />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
