import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CreditCard, Check, ArrowRight, Loader2, Sparkles, Package } from "lucide-react";
import api from "@/lib/api";
import { useBilling } from "@/context/BillingContext";

const CANCEL_REASONS = ["Too expensive", "Missing functionality", "Not using enough", "Technical issue", "Switching product", "Other"];

function Bar({ label, used, cap }) {
  const unlimited = cap === -1 || cap == null;
  const pct = unlimited ? 6 : Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
  return (
    <div>
      <div className="flex items-center justify-between text-sm"><span className="text-slate-600">{label}</span><span className="font-semibold text-slate-900">{used}{unlimited ? "" : ` / ${cap}`}</span></div>
      <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct > 85 ? "#F59E0B" : "var(--ceq-grad-cta)" }} /></div>
    </div>
  );
}

export default function Billing() {
  const navigate = useNavigate();
  const { refresh } = useBilling();
  const [data, setData] = useState(null);
  const [addons, setAddons] = useState([]);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");

  const load = async () => {
    const [s, p] = await Promise.all([api.get("/billing/subscription"), api.get("/billing/plans")]);
    setData(s.data); setAddons(p.data.addons);
  };
  useEffect(() => { load(); }, []);

  if (!data) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;
  const sub = data.subscription || {};
  const ent = data.entitlements || {};
  const usage = data.usage || {};

  const cancel = async () => {
    setBusy(true);
    try { await api.post("/billing/cancel", { reason }); toast.success("Subscription canceled"); setCancelOpen(false); await load(); await refresh(); }
    catch (e) { toast.error("Could not cancel"); } finally { setBusy(false); }
  };
  const pause = async () => {
    try { await api.post("/billing/cancel", { pause: true }); toast.success("Subscription paused"); await load(); await refresh(); }
    catch (e) { toast.error("Could not pause"); }
  };

  const statusLabel = { trialing: "Free trial", active: "Active", expired: "Expired", canceled: "Canceled", paused: "Paused" }[sub.status] || sub.status;

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><CreditCard className="h-4 w-4" /> Billing & Subscription</div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">Your plan</h1>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#0B1657] px-3 py-1 text-xs font-bold uppercase tracking-wide text-white" data-testid="billing-plan-badge">{data.planName || sub.plan}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{statusLabel}</span>
            </div>
            {sub.status === "trialing" && <p className="mt-2 text-sm text-slate-600">{data.trialDaysRemaining} days remaining in your trial.</p>}
            {sub.status === "active" && sub.current_period_end && <p className="mt-2 text-sm text-slate-600">Renews {new Date(sub.current_period_end).toLocaleDateString()} · {sub.billing_cycle}</p>}
          </div>
          <button data-testid="billing-change-plan" onClick={() => navigate("/pricing")} className="inline-flex items-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold">
            {sub.status === "active" ? "Change plan" : "Upgrade"} <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid sm:grid-cols-2 gap-5 border-t border-slate-100 pt-6">
          <Bar label="Content assets" used={usage.contentAssets || 0} cap={ent.maxContentAssets} />
          <Bar label="AI images" used={usage.aiImages || 0} cap={ent.maxAIImages} />
          <Bar label="Campaigns" used={usage.campaigns || 0} cap={ent.maxCampaigns ?? ent.maxContentAssets} />
          <Bar label="Brand workspaces" used={usage.brands || 0} cap={ent.maxBrands} />
        </div>
      </div>

      {/* Value */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[{ l: "Campaigns", v: usage.campaigns }, { l: "Content assets", v: usage.contentAssets }, { l: "Hours saved", v: usage.hoursSaved }, { l: "Brands active", v: usage.brands }].map((s) => (
          <div key={s.l} className="rounded-xl border border-slate-200 bg-white p-4"><p className="font-display text-2xl font-bold text-slate-900">{s.v ?? 0}</p><p className="text-xs text-slate-500">This period · {s.l}</p></div>
        ))}
      </div>

      {/* Add-ons */}
      <h2 className="mt-10 flex items-center gap-2 font-display text-lg font-bold text-slate-900"><Package className="h-5 w-5 text-[#2962FF]" /> Add-ons</h2>
      <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {addons.map((a) => (
          <div key={a.id} data-testid={`addon-${a.id}`} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="font-semibold text-sm text-slate-900">{a.name}</p>
            <p className="mt-1 text-2xl font-display font-bold text-slate-900">${a.price}<span className="text-xs font-medium text-slate-400">{a.unit}</span></p>
            <button data-testid={`addon-buy-${a.id}`} onClick={async () => { try { await api.post("/billing/addons/purchase", { addon_id: a.id }); toast.success(`${a.name} added`); await load(); await refresh(); } catch (e) { toast.error(e?.response?.data?.detail?.message || "Could not add"); } }} className="mt-3 w-full rounded-full border border-[#B7C2FF] px-4 py-2 text-xs font-semibold text-[#2962FF] hover:bg-[#F7F8FF]">Add</button>
          </div>
        ))}
      </div>

      {/* Manage */}
      {(sub.status === "active" || sub.status === "trialing") && (
        <div className="mt-10 flex flex-wrap gap-3">
          <button data-testid="billing-pause" onClick={pause} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Pause subscription</button>
          {!cancelOpen ? (
            <button data-testid="billing-cancel-open" onClick={() => setCancelOpen(true)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-50">Cancel subscription</button>
          ) : (
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-sm font-semibold text-slate-900">Before you go — why are you cancelling?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {CANCEL_REASONS.map((r) => (
                  <button key={r} onClick={() => setReason(r)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${reason === r ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-slate-200 text-slate-600"}`}>{r}</button>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <button data-testid="billing-cancel-confirm" onClick={cancel} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm cancel</button>
                <button onClick={() => setCancelOpen(false)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600">Keep my plan</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
