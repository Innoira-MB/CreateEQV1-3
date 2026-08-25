import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, Clock, Trash2, Loader2, X,
} from "lucide-react";
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval,
  format, addMonths, isSameMonth, isSameDay, parseISO,
} from "date-fns";
import api from "@/lib/api";
import { PLATFORMS, platformById } from "@/lib/constants";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const STATUS = {
  planned: { label: "Planned", color: "#6A48FF", bg: "#6A48FF14" },
  ready: { label: "Ready", color: "#2962FF", bg: "#2962FF14" },
  published: { label: "Published", color: "#0E9F6E", bg: "#0E9F6E14" },
};

const emptyForm = () => ({
  id: null, project_id: "", title: "", platform: "LinkedIn",
  date: format(new Date(), "yyyy-MM-dd"), time: "09:00", status: "planned", note: "",
});

export default function Calendar() {
  const [month, setMonth] = useState(new Date());
  const [posts, setPosts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([api.get("/schedule"), api.get("/projects")]);
      setPosts(s.data);
      setProjects(p.data);
    } catch (e) { toast.error("Could not load your calendar"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const postsByDay = useMemo(() => {
    const m = {};
    for (const p of posts) { (m[p.date] = m[p.date] || []).push(p); }
    return m;
  }, [posts]);

  const openNew = (date) => { setForm({ ...emptyForm(), date: date || format(new Date(), "yyyy-MM-dd") }); setDialogOpen(true); };
  const openEdit = (p) => { setForm({ ...p, project_id: p.project_id || "" }); setDialogOpen(true); };

  const onProjectPick = (pid) => {
    const proj = projects.find((x) => x.id === pid);
    setForm((f) => ({
      ...f, project_id: pid,
      title: f.title || proj?.title || "",
      platform: proj?.platform || (proj?.platforms || [])[0] || f.platform,
    }));
  };

  const save = async () => {
    if (!form.title.trim()) return toast.error("Add a title for this post");
    setSaving(true);
    try {
      const body = {
        project_id: form.project_id || null, title: form.title, platform: form.platform,
        date: form.date, time: form.time, status: form.status, note: form.note,
      };
      if (form.id) await api.put(`/schedule/${form.id}`, body);
      else await api.post("/schedule", body);
      toast.success(form.id ? "Schedule updated" : "Post scheduled");
      setDialogOpen(false);
      load();
    } catch (e) { toast.error(e?.response?.data?.detail || "Could not save"); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!form.id) return;
    try { await api.delete(`/schedule/${form.id}`); toast.success("Removed"); setDialogOpen(false); load(); }
    catch (e) { toast.error("Could not remove"); }
  };

  const counts = useMemo(() => ({
    total: posts.length,
    planned: posts.filter((p) => p.status === "planned").length,
    published: posts.filter((p) => p.status === "published").length,
  }), [posts]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]">
            <CalendarIcon className="h-4 w-4" /> Content Calendar
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#0B1657]">Plan every post</h1>
          <p className="mt-1 text-[#6E7492]">Schedule finished posts by platform, date and time. {counts.total} scheduled · {counts.planned} planned.</p>
        </div>
        <button data-testid="schedule-new-btn" onClick={() => openNew()} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold">
          <Plus className="h-4 w-4" /> Schedule post
        </button>
      </div>

      {/* Month nav */}
      <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#B7C2FF] bg-white px-4 py-3">
        <button data-testid="cal-prev" onClick={() => setMonth((m) => addMonths(m, -1))} className="h-9 w-9 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50"><ChevronLeft className="h-4 w-4" /></button>
        <p className="font-display text-lg font-bold text-[#0B1657]">{format(month, "MMMM yyyy")}</p>
        <button data-testid="cal-next" onClick={() => setMonth((m) => addMonths(m, 1))} className="h-9 w-9 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50"><ChevronRight className="h-4 w-4" /></button>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>
      ) : (
        <div className="mt-4 rounded-2xl border border-[#B7C2FF] bg-white overflow-hidden" data-testid="calendar-grid">
          <div className="grid grid-cols-7 border-b border-slate-100 bg-[#F7F8FF]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-[#6E7492]">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const dayPosts = postsByDay[key] || [];
              const inMonth = isSameMonth(day, month);
              const today = isSameDay(day, new Date());
              return (
                <button
                  key={key}
                  data-testid={`cal-day-${key}`}
                  onClick={() => openNew(key)}
                  className={`min-h-[104px] border-b border-r border-slate-100 p-1.5 text-left align-top transition-colors hover:bg-[#F7F8FF] ${inMonth ? "bg-white" : "bg-slate-50/60"}`}
                >
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${today ? "bg-[#2962FF] text-white" : inMonth ? "text-[#0B1657]" : "text-slate-300"}`}>{format(day, "d")}</span>
                  <div className="mt-1 space-y-1">
                    {dayPosts.slice(0, 3).map((p) => {
                      const st = STATUS[p.status] || STATUS.planned;
                      const Icon = platformById(p.platform).icon;
                      return (
                        <div
                          key={p.id}
                          data-testid={`cal-post-${p.id}`}
                          onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium truncate"
                          style={{ background: st.bg, color: st.color }}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          <span className="truncate">{p.time} {p.title}</span>
                        </div>
                      );
                    })}
                    {dayPosts.length > 3 && <span className="text-[10px] text-[#6E7492]">+{dayPosts.length - 3} more</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#6E7492]">
        {Object.values(STATUS).map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /> {s.label}</span>
        ))}
      </div>

      {/* Schedule dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit scheduled post" : "Schedule a post"}</DialogTitle>
            <DialogDescription>Plan this post inside CreateEQ. No account connection needed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-[#6E7492]">From a project (optional)</label>
              <Select value={form.project_id || "none"} onValueChange={(v) => (v === "none" ? setForm((f) => ({ ...f, project_id: "" })) : onProjectPick(v))}>
                <SelectTrigger data-testid="schedule-project" className="mt-1 rounded-lg border-[#B7C2FF]"><SelectValue placeholder="Pick a project" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None (free post) —</SelectItem>
                  {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E7492]">Title</label>
              <input data-testid="schedule-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="What are you posting?" className="mt-1 w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#6E7492]">Platform</label>
                <Select value={form.platform} onValueChange={(v) => setForm((f) => ({ ...f, platform: v }))}>
                  <SelectTrigger data-testid="schedule-platform" className="mt-1 rounded-lg border-[#B7C2FF]"><SelectValue /></SelectTrigger>
                  <SelectContent>{PLATFORMS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#6E7492]">Status</label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger data-testid="schedule-status" className="mt-1 rounded-lg border-[#B7C2FF]"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#6E7492]">Date</label>
                <input data-testid="schedule-date" type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
              </div>
              <div>
                <label className="text-xs font-medium text-[#6E7492]">Time</label>
                <input data-testid="schedule-time" type="time" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#B7C2FF] px-3 py-2 text-sm outline-none focus:border-[#2962FF]" />
              </div>
            </div>
          </div>
          <DialogFooter className="mt-2 flex items-center justify-between sm:justify-between">
            {form.id ? (
              <button data-testid="schedule-delete" onClick={remove} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /> Remove</button>
            ) : <span />}
            <button data-testid="schedule-save" onClick={save} disabled={saving} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />} {form.id ? "Save" : "Schedule"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
