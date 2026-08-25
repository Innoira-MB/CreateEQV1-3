import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { BarChart3, Users, TrendingUp, Loader2 } from "lucide-react";
import api from "@/lib/api";

function Stat({ label, value, prefix = "" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5" data-testid={`metric-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
      <p className="font-display text-3xl font-bold text-slate-900">{prefix}{value ?? 0}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}

export default function AdminAnalytics() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/admin/analytics").then((r) => setD(r.data)).catch(() => toast.error("Admin only")); }, []);
  if (!d) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;
  const funnelSteps = [
    ["Trial started", d.funnel.trial_started], ["Brand created", d.funnel.brand_created],
    ["First campaign", d.funnel.first_campaign], ["Pricing viewed", d.funnel.pricing_viewed],
    ["Checkout started", d.funnel.checkout_started], ["Converted", d.funnel.trial_converted],
  ];
  const max = Math.max(1, ...funnelSteps.map((s) => s[1]));
  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><BarChart3 className="h-4 w-4" /> Admin · SaaS Analytics</div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">Growth metrics</h1>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="MRR" value={d.mrr} prefix="$" /><Stat label="ARR" value={d.arr} prefix="$" />
        <Stat label="ARPU" value={d.arpu} prefix="$" /><Stat label="Trial conversion %" value={d.trialConversion} />
        <Stat label="Total users" value={d.totalUsers} /><Stat label="Trial users" value={d.trialUsers} />
        <Stat label="Active paid" value={d.activePaid} /><Stat label="Churned" value={d.churn} />
      </div>

      <div className="mt-8 grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="font-semibold text-slate-900 flex items-center gap-2"><Users className="h-4 w-4 text-[#2962FF]" /> Customers by plan</p>
          <div className="mt-4 space-y-3">
            {["create", "grow", "scale"].map((p) => (
              <div key={p} className="flex items-center justify-between text-sm"><span className="capitalize text-slate-600">{p}</span><span className="font-bold text-slate-900">{d.byPlan[p] || 0}</span></div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="font-semibold text-slate-900 flex items-center gap-2"><TrendingUp className="h-4 w-4 text-[#2962FF]" /> Trial funnel</p>
          <div className="mt-4 space-y-2.5" data-testid="trial-funnel">
            {funnelSteps.map(([label, v]) => (
              <div key={label}>
                <div className="flex items-center justify-between text-xs text-slate-600"><span>{label}</span><span className="font-semibold text-slate-900">{v}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(v / max) * 100}%`, background: "var(--ceq-grad-cta)" }} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="font-semibold text-slate-900">Most-used templates</p>
          <ul className="mt-3 space-y-2">{(d.topTemplates || []).map((t, i) => <li key={i} className="flex justify-between text-sm text-slate-600"><span className="truncate">{t.name}</span><span className="font-semibold">{t.useCount || 0}</span></li>)}</ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="font-semibold text-slate-900">Cancellation reasons</p>
          {Object.keys(d.cancelReasons || {}).length === 0 ? <p className="mt-3 text-sm text-slate-400">No cancellations yet.</p> :
            <ul className="mt-3 space-y-2">{Object.entries(d.cancelReasons).map(([r, c]) => <li key={r} className="flex justify-between text-sm text-slate-600"><span>{r}</span><span className="font-semibold">{c}</span></li>)}</ul>}
        </div>
      </div>
    </div>
  );
}
